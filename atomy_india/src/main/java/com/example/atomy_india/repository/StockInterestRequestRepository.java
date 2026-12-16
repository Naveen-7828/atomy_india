package com.example.atomy_india.repository;

import com.example.atomy_india.model.StockInterestRequest;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StockInterestRequestRepository extends MongoRepository<StockInterestRequest, String> {

    Optional<StockInterestRequest> findFirstByDistributorIdAndProductIdAndCustomerEmailIgnoreCaseAndStatus(
            String distributorId, String productId, String customerEmail, String status);

    List<StockInterestRequest> findByDistributorIdAndStatusOrderByCreatedAtDesc(String distributorId, String status);

    List<StockInterestRequest> findByDistributorIdAndProductIdAndStatus(
            String distributorId, String productId, String status);

    List<StockInterestRequest> findByCustomerEmailIgnoreCaseAndStatusOrderByCreatedAtDesc(
            String customerEmail, String status);
}
