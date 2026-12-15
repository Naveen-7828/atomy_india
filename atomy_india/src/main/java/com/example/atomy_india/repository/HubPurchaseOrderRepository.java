package com.example.atomy_india.repository;

import com.example.atomy_india.model.HubPurchaseOrder;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface HubPurchaseOrderRepository extends MongoRepository<HubPurchaseOrder, String> {
    List<HubPurchaseOrder> findByDistributorIdOrderByPurchasedAtDesc(String distributorId);
    List<HubPurchaseOrder> findAllByOrderByPurchasedAtDesc();
}
