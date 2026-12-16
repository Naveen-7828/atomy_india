package com.example.atomy_india.controller;

import com.example.atomy_india.model.DistributorUser;
import com.example.atomy_india.model.StockInterestRequest;
import com.example.atomy_india.repository.DistributorRepository;
import com.example.atomy_india.repository.StockInterestRequestRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/stock-interests")
@CrossOrigin(origins = "*")
public class StockInterestController {

    private final StockInterestRequestRepository stockInterestRepository;
    private final DistributorRepository distributorRepository;

    public StockInterestController(StockInterestRequestRepository stockInterestRepository,
                                   DistributorRepository distributorRepository) {
        this.stockInterestRepository = stockInterestRepository;
        this.distributorRepository = distributorRepository;
    }

    private String resolveDistributorForPincode(String pincode) {
        String cleanPin = pincode != null ? pincode.trim() : "";
        List<DistributorUser> all = distributorRepository.findAll();
        if (!cleanPin.isEmpty()) {
            for (DistributorUser d : all) {
                if (!"PRIMARY".equalsIgnoreCase(d.getDistributorRole() != null ? d.getDistributorRole() : "PRIMARY")) {
                    continue;
                }
                if (cleanPin.equals(d.getPrimaryPincode() != null ? d.getPrimaryPincode().trim() : "")) {
                    return d.getEffectiveHubId();
                }
                if (d.getAssignedPincodes() != null && d.getAssignedPincodes().stream().anyMatch(p -> cleanPin.equals(String.valueOf(p).trim()))) {
                    return d.getEffectiveHubId();
                }
            }
        }
        return "DIST-635002";
    }

    @PostMapping
    public ResponseEntity<?> registerInterest(@RequestBody Map<String, Object> body) {
        String productId = body.get("productId") != null ? body.get("productId").toString().trim() : "";
        String productName = body.get("productName") != null ? body.get("productName").toString().trim() : "Product";
        String customerEmail = body.get("customerEmail") != null ? body.get("customerEmail").toString().trim().toLowerCase() : "";
        String customerName = body.get("customerName") != null ? body.get("customerName").toString().trim() : "Customer";
        String pincode = body.get("pincode") != null ? body.get("pincode").toString().trim() : "";

        if (productId.isEmpty() || customerEmail.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Product ID and customer email are required."));
        }

        String distributorId = resolveDistributorForPincode(pincode);
        Optional<StockInterestRequest> existingOpt = stockInterestRepository
                .findFirstByDistributorIdAndProductIdAndCustomerEmailIgnoreCaseAndStatus(
                        distributorId, productId, customerEmail, "PENDING");

        if (existingOpt.isPresent()) {
            StockInterestRequest existing = existingOpt.get();
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "alreadyRequested", true,
                    "message", "You are already on the notify list. Your regional distributor has been alerted.",
                    "request", existing
            ));
        }

        StockInterestRequest req = new StockInterestRequest();
        req.setProductId(productId);
        req.setProductName(productName);
        req.setCustomerEmail(customerEmail);
        req.setCustomerName(customerName.isEmpty() ? "Customer" : customerName);
        req.setPincode(pincode);
        req.setDistributorId(distributorId);
        req.setStatus("PENDING");
        req.setCreatedAt(LocalDateTime.now());
        StockInterestRequest saved = stockInterestRepository.save(req);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "alreadyRequested", false,
                "message", "Interest recorded! Your regional distributor has been notified to restock this item.",
                "request", saved
        ));
    }

    @GetMapping("/distributor/{distributorId}")
    public ResponseEntity<?> getDistributorPendingInterests(@PathVariable String distributorId) {
        String hubId = distributorId != null ? distributorId.trim() : "";
        Optional<DistributorUser> distOpt = distributorRepository.findByDistributorId(hubId);
        if (distOpt.isPresent()) {
            hubId = distOpt.get().getEffectiveHubId();
        }
        List<StockInterestRequest> list = stockInterestRepository
                .findByDistributorIdAndStatusOrderByCreatedAtDesc(hubId, "PENDING");

        Map<String, Long> byProductCounts = new LinkedHashMap<>();
        for (StockInterestRequest r : list) {
            if (r.getProductId() != null) {
                byProductCounts.merge(r.getProductId(), 1L, Long::sum);
            }
        }

        return ResponseEntity.ok(Map.of(
                "requests", list,
                "byProductCounts", byProductCounts
        ));
    }

    @GetMapping("/customer")
    public ResponseEntity<?> getCustomerPendingInterests(@RequestParam String email) {
        if (email == null || email.trim().isEmpty()) {
            return ResponseEntity.ok(Collections.emptyList());
        }
        List<StockInterestRequest> list = stockInterestRepository
                .findByCustomerEmailIgnoreCaseAndStatusOrderByCreatedAtDesc(email.trim(), "PENDING");
        return ResponseEntity.ok(list);
    }
}
