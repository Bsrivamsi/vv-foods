package com.vvfoods.repo;

import com.vvfoods.model.Review;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface ReviewRepo extends JpaRepository<Review, String> {
    Optional<Review> findByOrderId(String orderId);
    boolean existsByOrderId(String orderId);
}
