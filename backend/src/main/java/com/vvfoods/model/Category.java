package com.vvfoods.model;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "categories")
public class Category {
    @Id public String id = UUID.randomUUID().toString();
    @Column(nullable = false, unique = true, length = 60) public String name;
    public int sort;
    public String image;
    public boolean isActive = true;
}
