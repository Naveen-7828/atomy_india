package com.example.atomy_india.repository;

import com.example.atomy_india.model.ReferralApplication;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface ReferralApplicationRepository extends MongoRepository<ReferralApplication, String> {
    List<ReferralApplication> findAllByOrderByCreatedAtDesc();
    List<ReferralApplication> findByStatusOrderByCreatedAtDesc(String status);
    Optional<ReferralApplication> findByApplicationId(String applicationId);
}
