package com.vvfoods.repo;

import com.vvfoods.model.MenuItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MenuItemRepo extends JpaRepository<MenuItem, String> {
    List<MenuItem> findAllByOrderBySortAscNameAsc();
    boolean existsByCategoryId(String categoryId);
}
