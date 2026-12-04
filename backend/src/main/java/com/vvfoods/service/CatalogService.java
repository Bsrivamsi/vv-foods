package com.vvfoods.service;

import com.vvfoods.config.ApiException;
import com.vvfoods.model.*;
import com.vvfoods.repo.*;
import com.vvfoods.web.Dto;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class CatalogService {
    private final SettingsRepo settings;
    private final CategoryRepo categories;
    private final MenuItemRepo items;
    private final ItemVariantRepo variants;
    private final CouponRepo coupons;

    public CatalogService(SettingsRepo s, CategoryRepo c, MenuItemRepo i, ItemVariantRepo v, CouponRepo cp) {
        settings = s; categories = c; items = i; variants = v; coupons = cp;
    }

    public RestaurantSettings settings() { return settings.findById(1).orElseGet(() -> settings.save(new RestaurantSettings())); }

    @Transactional
    public RestaurantSettings updateSettings(RestaurantSettings in) {
        in.id = 1;
        if (in.openTime == null || !in.openTime.matches("\\d{2}:\\d{2}.*") || in.closeTime == null || !in.closeTime.matches("\\d{2}:\\d{2}.*"))
            throw ApiException.bad("Opening hours must be HH:MM");
        in.openTime = in.openTime.substring(0, 5); in.closeTime = in.closeTime.substring(0, 5);
        if (in.deliveryRadiusKm <= 0 || in.deliveryRadiusKm > 50) throw ApiException.bad("Delivery radius must be between 0 and 50 km");
        if (in.gstPercent < 0 || in.gstPercent > 28) throw ApiException.bad("GST must be between 0 and 28%");
        if (in.prepTimeMinutes != null && (in.prepTimeMinutes < 1 || in.prepTimeMinutes > 180)) throw ApiException.bad("Preparation time must be between 1 and 180 minutes");
        if (in.avgSpeedKmph != null && (in.avgSpeedKmph < 5 || in.avgSpeedKmph > 80)) throw ApiException.bad("Average rider speed must be between 5 and 80 km/h");
        return settings.save(in);
    }

    public List<Category> categories() { return categories.findAllByOrderBySortAscNameAsc(); }

    @Transactional
    public Category saveCategory(Category c) {
        if (c.name == null || c.name.isBlank()) throw ApiException.bad("Category name is required");
        c.name = c.name.trim();
        if (c.id == null || c.id.isBlank()) c.id = UUID.randomUUID().toString();
        if (categories.existsByNameIgnoreCaseAndIdNot(c.name, c.id)) throw ApiException.conflict("A category with this name exists");
        return categories.save(c);
    }

    @Transactional
    public void deleteCategory(String id) {
        if (items.existsByCategoryId(id)) throw ApiException.conflict("Move or delete the items in this category first.");
        categories.deleteById(id);
    }

    public List<MenuItem> menu() {
        List<MenuItem> list = items.findAllByOrderBySortAscNameAsc();
        Map<String, List<ItemVariant>> byItem = variants.findAll().stream()
                .sorted(Comparator.comparingInt(v -> v.sort)).collect(Collectors.groupingBy(v -> v.itemId));
        list.forEach(m -> m.variants = byItem.getOrDefault(m.id, new ArrayList<>()));
        return list;
    }

    public MenuItem item(String id) {
        MenuItem m = items.findById(id).orElseThrow(() -> ApiException.notFound("Menu item not found"));
        m.variants = variants.findByItemIdOrderBySortAsc(id);
        return m;
    }

    @Transactional
    public MenuItem saveItem(Dto.MenuItemInput in) {
        if (!categories.existsById(in.categoryId)) throw ApiException.bad("Choose a valid category");
        MenuItem m = in.id != null && !in.id.isBlank() ? items.findById(in.id).orElse(new MenuItem()) : new MenuItem();
        if (in.id != null && !in.id.isBlank()) m.id = in.id;
        m.categoryId = in.categoryId; m.name = in.name.trim(); m.description = in.description == null ? "" : in.description.trim();
        m.price = Money.r2(in.price); m.isVeg = in.isVeg; m.spiceLevel = in.spiceLevel; m.imageUrl = blankToNull(in.imageUrl);
        m.isAvailable = in.isAvailable; m.isBestseller = in.isBestseller; m.prepMinutes = in.prepMinutes; m.sort = in.sort;
        items.save(m);
        variants.deleteByItemId(m.id);
        variants.flush();
        int i = 0;
        for (Dto.VariantInput v : in.variants) {
            if (v.name == null || v.name.isBlank()) continue;
            ItemVariant iv = new ItemVariant();
            if (v.id != null && !v.id.isBlank()) iv.id = v.id;
            iv.itemId = m.id; iv.name = v.name.trim(); iv.price = Money.r2(v.price); iv.sort = i++; iv.isAvailable = v.isAvailable;
            variants.save(iv);
        }
        return item(m.id);
    }

    @Transactional
    public void patchItem(String id, Dto.MenuPatch p) {
        MenuItem m = items.findById(id).orElseThrow(() -> ApiException.notFound("Menu item not found"));
        if (p.isAvailable != null) m.isAvailable = p.isAvailable;
        if (p.isBestseller != null) m.isBestseller = p.isBestseller;
        if (p.isVeg != null) m.isVeg = p.isVeg;
        items.save(m);
    }

    @Transactional
    public void deleteItem(String id) { variants.deleteByItemId(id); items.deleteById(id); }

    public List<Coupon> publicCoupons() {
        Instant now = Instant.now();
        return coupons.findByIsPublicTrueAndActiveTrueOrderByMinOrderAsc().stream()
                .filter(c -> c.validTo == null || c.validTo.isAfter(now)).toList();
    }

    public List<Coupon> allCoupons() { return coupons.findAllByOrderByCreatedAtDesc(); }

    @Transactional
    public Coupon saveCoupon(Coupon c) {
        if (c.code == null || !c.code.trim().toUpperCase().matches("[A-Z0-9_-]{3,20}")) throw ApiException.bad("Code must be 3–20 letters/numbers, no spaces");
        c.code = c.code.trim().toUpperCase();
        if (!"percent".equals(c.type) && !"flat".equals(c.type)) throw ApiException.bad("Type must be percent or flat");
        if (c.value <= 0 || ("percent".equals(c.type) && c.value > 100)) throw ApiException.bad("Enter a valid discount value");
        if (c.id == null || c.id.isBlank()) c.id = UUID.randomUUID().toString();
        String id = c.id;
        coupons.findByCodeIgnoreCase(c.code).filter(x -> !x.id.equals(id)).ifPresent(x -> { throw ApiException.conflict("Coupon code already exists"); });
        Coupon existing = coupons.findById(c.id).orElse(null);
        if (existing != null) c.createdAt = existing.createdAt;
        if (c.createdAt == null) c.createdAt = Instant.now();
        if (c.description == null) c.description = "";
        return coupons.save(c);
    }

    @Transactional
    public void deleteCoupon(String id) { coupons.deleteById(id); }

    private static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
