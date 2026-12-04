package com.vvfoods.repo;

import com.vvfoods.model.PasswordResetCode;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface PasswordResetCodeRepo extends JpaRepository<PasswordResetCode, String> {
    long countByUserIdAndCreatedAtAfter(String userId, Instant after);
    Optional<PasswordResetCode> findFirstByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(String userId);
    List<PasswordResetCode> findByUserIdAndUsedAtIsNull(String userId);
    void deleteByCreatedAtBefore(Instant before);
}
