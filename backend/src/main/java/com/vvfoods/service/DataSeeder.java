package com.vvfoods.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vvfoods.config.AppProps;
import com.vvfoods.model.*;
import com.vvfoods.repo.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.io.InputStream;
import java.time.Instant;

/** First start only: loads the menu/coupons/settings from seed.json and creates the owner (admin) account. */
@Component
public class DataSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    private final ObjectMapper json;
    private final SettingsRepo settings; private final CategoryRepo categories; private final MenuItemRepo items;
    private final ItemVariantRepo variants; private final CouponRepo coupons; private final UserRepo users;
    private final RiderStatusRepo riderStatus; private final PasswordEncoder enc; private final AppProps props;

    public DataSeeder(ObjectMapper json, SettingsRepo settings, CategoryRepo categories, MenuItemRepo items, ItemVariantRepo variants,
                      CouponRepo coupons, UserRepo users, RiderStatusRepo riderStatus, PasswordEncoder enc, AppProps props) {
        this.json = json; this.settings = settings; this.categories = categories; this.items = items; this.variants = variants;
        this.coupons = coupons; this.users = users; this.riderStatus = riderStatus; this.enc = enc; this.props = props;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        if (categories.count() == 0) seedCatalog();
        if (users.countByRole(User.Role.admin) == 0) seedStaff();
    }

    private void seedCatalog() throws Exception {
        try (InputStream in = new ClassPathResource("seed.json").getInputStream()) {
            JsonNode root = json.readTree(in);
            if (!settings.existsById(1)) settings.save(json.treeToValue(root.get("settings"), RestaurantSettings.class));
            for (JsonNode n : root.get("categories")) categories.save(json.treeToValue(n, Category.class));
            for (JsonNode n : root.get("menu_items")) items.save(json.treeToValue(n, MenuItem.class));
            for (JsonNode n : root.get("item_variants")) variants.save(json.treeToValue(n, ItemVariant.class));
            for (JsonNode n : root.get("coupons")) { Coupon c = json.treeToValue(n, Coupon.class); c.createdAt = Instant.now(); coupons.save(c); }
            log.info("Seeded menu: {} categories, {} items", categories.count(), items.count());
        }
    }

    private void seedStaff() {
        var b = props.bootstrap();
        User admin = new User();
        admin.fullName = "VV Foods Owner"; admin.email = b.adminEmail().toLowerCase(); admin.phone = b.adminPhone();
        admin.role = User.Role.admin; admin.passwordHash = enc.encode(b.adminPassword());
        users.save(admin);
        log.warn("Created admin account {} — sign in and change its password (Profile → Change password).", admin.email);
        if (b.demoRider() && users.findByEmailIgnoreCase("ravi@vvfoods.in").isEmpty()) {
            User r = new User();
            r.fullName = "Ravi Kumar"; r.email = "ravi@vvfoods.in"; r.phone = "+919000000001"; r.role = User.Role.delivery;
            r.passwordHash = enc.encode("Rider@123");
            users.save(r);
            RiderStatus s = new RiderStatus(); s.riderId = r.id; s.isOnline = false; riderStatus.save(s);
            log.warn("Created demo rider ravi@vvfoods.in / Rider@123 (set DEMO_RIDER=false to skip).");
        }
    }
}
