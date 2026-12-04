package com.vvfoods.repo;

import com.vvfoods.model.ItemVariant;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ItemVariantRepo extends JpaRepository<ItemVariant, String> {
    List<ItemVariant> findByItemIdOrderBySortAsc(String itemId);
    void deleteByItemId(String itemId);
}
