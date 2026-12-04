package com.vvfoods.repo;

import com.vvfoods.model.Address;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface AddressRepo extends JpaRepository<Address, String> {
    List<Address> findByUserIdOrderByIsDefaultDescCreatedAtAsc(String userId);
    Optional<Address> findByIdAndUserId(String id, String userId);
}
