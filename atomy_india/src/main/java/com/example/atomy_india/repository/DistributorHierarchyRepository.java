package com.example.atomy_india.repository;

import com.example.atomy_india.model.DistributorHierarchy;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DistributorHierarchyRepository extends MongoRepository<DistributorHierarchy, String> {
    Optional<DistributorHierarchy> findByDistributorId(String distributorId);
    List<DistributorHierarchy> findBySponsorDistributorId(String sponsorDistributorId);
}
