package com.vvfoods.web;

import com.vvfoods.model.*;
import com.vvfoods.service.CatalogService;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api")
public class CatalogController {
    private final CatalogService catalog;
    public CatalogController(CatalogService catalog) { this.catalog = catalog; }

    @GetMapping("/settings") public RestaurantSettings settings() { return catalog.settings(); }
    @GetMapping("/categories") public List<Category> categories() { return catalog.categories(); }
    @GetMapping("/menu") public List<MenuItem> menu() { return catalog.menu(); }
    @GetMapping("/coupons/public") public List<Coupon> coupons() { return catalog.publicCoupons(); }
}
