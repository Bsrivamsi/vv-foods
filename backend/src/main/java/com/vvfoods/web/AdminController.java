package com.vvfoods.web;

import com.vvfoods.config.ApiException;
import com.vvfoods.config.AppProps;
import com.vvfoods.config.Current;
import com.vvfoods.model.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vvfoods.repo.CategoryRepo;
import com.vvfoods.repo.CouponRepo;
import com.vvfoods.repo.RiderStatusRepo;
import com.vvfoods.repo.UserRepo;
import com.vvfoods.service.AuthService;
import com.vvfoods.service.CatalogService;
import com.vvfoods.service.EventHub;
import com.vvfoods.service.OrderService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp", "image/gif");
    private final Current current; private final CatalogService catalog; private final OrderService orders; private final AuthService auth;
    private final UserRepo users; private final RiderStatusRepo riderStatus; private final EventHub events; private final AppProps props;
    private final ObjectMapper json; private final CategoryRepo categories; private final CouponRepo coupons;

    public AdminController(Current current, CatalogService catalog, OrderService orders, AuthService auth, UserRepo users,
                           RiderStatusRepo riderStatus, EventHub events, AppProps props, ObjectMapper json,
                           CategoryRepo categories, CouponRepo coupons) {
        this.current = current; this.catalog = catalog; this.orders = orders; this.auth = auth; this.users = users;
        this.riderStatus = riderStatus; this.events = events; this.props = props; this.json = json;
        this.categories = categories; this.coupons = coupons;
    }

    // ---- settings & catalog
    /** Partial updates: only the fields sent are changed. */
    @PutMapping("/settings")
    public RestaurantSettings settings(@RequestBody JsonNode patch) throws Exception {
        return catalog.updateSettings(json.readerForUpdating(catalog.settings()).readValue(patch));
    }

    @PostMapping("/categories")
    public Category saveCategory(@RequestBody JsonNode body) throws Exception {
        String id = body.path("id").asText(null);
        Category base = id == null ? new Category() : categories.findById(id).orElseGet(Category::new);
        return catalog.saveCategory(json.readerForUpdating(base).readValue(body));
    }
    @DeleteMapping("/categories/{id}") public void deleteCategory(@PathVariable String id) { catalog.deleteCategory(id); }
    @PostMapping("/menu") public MenuItem saveItem(@Valid @RequestBody Dto.MenuItemInput m) { return catalog.saveItem(m); }
    @PatchMapping("/menu/{id}") public void patchItem(@PathVariable String id, @RequestBody Dto.MenuPatch p) { catalog.patchItem(id, p); }
    @DeleteMapping("/menu/{id}") public void deleteItem(@PathVariable String id) { catalog.deleteItem(id); }

    @PostMapping("/uploads")
    public Map<String, String> upload(@RequestParam("file") MultipartFile file, HttpServletRequest req) throws Exception {
        if (file.isEmpty() || !IMAGE_TYPES.contains(file.getContentType())) throw ApiException.bad("Upload a JPG, PNG or WebP image");
        String ext = switch (Objects.requireNonNull(file.getContentType())) {
            case "image/png" -> "png"; case "image/webp" -> "webp"; case "image/gif" -> "gif"; default -> "jpg";
        };
        Path dir = Path.of(props.uploadDir(), "items").toAbsolutePath().normalize();
        Files.createDirectories(dir);
        String name = UUID.randomUUID() + "." + ext;
        file.transferTo(dir.resolve(name));
        String base = props.publicBaseUrl() != null && !props.publicBaseUrl().isBlank()
                ? props.publicBaseUrl().replaceAll("/$", "") : ServletUriComponentsBuilder.fromContextPath(req).build().toUriString();
        return Map.of("url", base + "/uploads/items/" + name);
    }

    @GetMapping("/coupons") public List<Coupon> coupons() { return catalog.allCoupons(); }
    @PostMapping("/coupons")
    public Coupon saveCoupon(@RequestBody JsonNode body) throws Exception {
        String id = body.path("id").asText(null);
        Coupon base = id == null ? new Coupon() : coupons.findById(id).orElseGet(Coupon::new);
        return catalog.saveCoupon(json.readerForUpdating(base).readValue(body));
    }
    @DeleteMapping("/coupons/{id}") public void deleteCoupon(@PathVariable String id) { catalog.deleteCoupon(id); }

    // ---- orders
    @GetMapping("/orders")
    public List<Order> orders(@RequestParam(required = false) String since, @RequestParam(required = false) List<String> statuses,
                              @RequestParam(defaultValue = "1000") int limit) {
        return orders.adminList(since == null || since.isBlank() ? null : Instant.parse(since), statuses, limit);
    }
    @PostMapping("/order-items") public List<OrderItem> orderItems(@RequestBody Dto.IdList ids) { return orders.itemsFor(ids.ids); }
    @PostMapping("/orders/{id}/status") public void status(@PathVariable String id, @Valid @RequestBody Dto.StatusChange s) { orders.adminSetStatus(id, s.status, s.reason, current.user()); }
    @PostMapping("/orders/{id}/assign") public void assign(@PathVariable String id, @Valid @RequestBody Dto.Assign a) { orders.adminAssignRider(id, a.riderId, current.user()); }

    // ---- people
    @GetMapping("/riders") public List<Dto.RiderInfo> riders() { return orders.riders(); }

    @PostMapping("/riders") @Transactional
    public User createRider(@Valid @RequestBody Dto.RiderCreate r) {
        User u = auth.createStaff(r.fullName, r.phone, r.email, r.password, User.Role.delivery);
        RiderStatus s = new RiderStatus(); s.riderId = u.id; s.isOnline = false; riderStatus.save(s);
        events.riderStatus();
        return u;
    }

    @PatchMapping("/users/{id}/active") @Transactional
    public void setActive(@PathVariable String id, @RequestBody Dto.Active a) {
        User me = current.user();
        if (me.id.equals(id) && !a.active) throw ApiException.bad("You cannot disable your own account");
        User u = users.findById(id).orElseThrow(() -> ApiException.notFound("User not found"));
        u.isActive = a.active;
        users.save(u);
        if (u.role == User.Role.delivery && !a.active) riderStatus.findById(id).ifPresent(s -> { s.isOnline = false; riderStatus.save(s); });
        events.riderStatus();
    }

    @GetMapping("/customers") public List<Dto.CustomerInfo> customers() { return orders.customers(); }

    /** Fallback when a rider/customer cannot receive the reset email: set a temporary password they must change after signing in. */
    @PostMapping("/users/{id}/temp-password")
    public void tempPassword(@PathVariable String id, @Valid @RequestBody Dto.TempPassword t) { auth.adminTempPassword(current.user(), id, t.password); }

    // ---- reports
    /** Per-rider deliveries, earnings, COD cash and order value for IST dates from..to (inclusive). Defaults to today (IST). */
    @GetMapping("/reports/rider-earnings")
    public Dto.RiderEarningsReport riderEarnings(@RequestParam(required = false) String from, @RequestParam(required = false) String to) {
        java.time.LocalDate today = java.time.LocalDate.now(com.vvfoods.service.Money.IST);
        try {
            java.time.LocalDate f = from == null || from.isBlank() ? today : java.time.LocalDate.parse(from);
            java.time.LocalDate t = to == null || to.isBlank() ? f : java.time.LocalDate.parse(to);
            return orders.riderEarnings(f, t);
        } catch (java.time.format.DateTimeParseException e) {
            throw ApiException.bad("Dates must be YYYY-MM-DD");
        }
    }
}
