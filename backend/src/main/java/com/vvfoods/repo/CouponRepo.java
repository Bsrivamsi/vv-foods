package com.vvfoods.repo;

import com.vvfoods.model.Coupon;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CouponRepo extends JpaRepository<Coupon, String> {
    Optional<Coupon> findByCodeIgnoreCase(String code);
    List<Coupon> findAllByOrderByCreatedAtDesc();
    List<Coupon> findByIsPublicTrueAndActiveTrueOrderByMinOrderAsc();
}
