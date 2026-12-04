package com.vvfoods.repo;

import com.vvfoods.model.RiderLocation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface RiderLocationRepo extends JpaRepository<RiderLocation, String> {
    Optional<RiderLocation> findFirstByOrderId(String orderId);
}
