package com.vvfoods.repo;

import com.vvfoods.model.RestaurantSettings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SettingsRepo extends JpaRepository<RestaurantSettings, Integer> {}
