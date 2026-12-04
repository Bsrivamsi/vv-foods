package com.vvfoods.repo;

import com.vvfoods.model.Order;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OrderRepo extends JpaRepository<Order, String> {
    List<Order> findByCustomerIdOrderByCreatedAtDesc(String customerId, Pageable p);
    List<Order> findByCustomerId(String customerId);
    List<Order> findByIdInAndCustomerId(Collection<String> ids, String customerId);
    List<Order> findByRiderIdAndStatusInOrderByCreatedAtDesc(String riderId, Collection<String> statuses, Pageable p);
    List<Order> findByStatusIn(Collection<String> statuses);
    List<Order> findByStatusAndPaymentMethodAndCreatedAtBefore(String status, String method, Instant before);
    List<Order> findByCustomerIdAndOrderTypeAndStatusIn(String customerId, String orderType, Collection<String> statuses);
    List<Order> findByCustomerIdAndOrderTypeOrderByCreatedAtDesc(String customerId, String orderType, Pageable p);
    List<Order> findByStatusAndDeliveredAtGreaterThanEqualAndDeliveredAtLessThan(String status, Instant from, Instant to);
    Optional<Order> findByRazorpayOrderId(String rzpId);
    long countByCustomerIdAndStatusIn(String customerId, Collection<String> statuses);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.id = :id")
    Optional<Order> lockById(@Param("id") String id);

    List<Order> findByCreatedAtGreaterThanEqualOrderByCreatedAtDesc(Instant since, Pageable p);
    List<Order> findByCreatedAtGreaterThanEqualAndStatusInOrderByCreatedAtDesc(Instant since, Collection<String> statuses, Pageable p);

    @Query("select coalesce(max(o.orderNo), 1000) from Order o")
    long maxOrderNo();

    @Query("select count(o) from Order o where upper(o.couponCode) = upper(:code) and o.status not in ('cancelled','rejected','payment_pending')")
    long countCouponUses(@Param("code") String code);
}
