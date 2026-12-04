package com.vvfoods.repo;

import com.vvfoods.model.Category;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CategoryRepo extends JpaRepository<Category, String> {
    List<Category> findAllByOrderBySortAscNameAsc();
    boolean existsByNameIgnoreCaseAndIdNot(String name, String id);
}
