package com.vvfoods.repo;

import com.vvfoods.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserRepo extends JpaRepository<User, String> {
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByPhone(String phone);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByPhone(String phone);
    List<User> findByRoleOrderByFullName(User.Role role);
    List<User> findByRoleOrderByCreatedAtDesc(User.Role role);
    long countByRole(User.Role role);
}
