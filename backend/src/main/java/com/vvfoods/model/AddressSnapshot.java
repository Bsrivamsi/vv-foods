package com.vvfoods.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Copy of the delivery address stored on the order (so later edits to the address book do not change history). */
@Embeddable
public class AddressSnapshot {
    @Column(name = "addr_label") public String label;
    @Column(name = "addr_line", length = 300) public String line;
    @Column(name = "addr_landmark") public String landmark;
    @Column(name = "addr_lat") public double lat;
    @Column(name = "addr_lng") public double lng;
}
