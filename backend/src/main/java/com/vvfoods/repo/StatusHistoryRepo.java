package com.vvfoods.repo;

import com.vvfoods.model.StatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface StatusHistoryRepo extends JpaRepository<StatusHistory, Long> {
    List<StatusHistory> findByOrderIdOrderByIdAsc(String orderId);
}
