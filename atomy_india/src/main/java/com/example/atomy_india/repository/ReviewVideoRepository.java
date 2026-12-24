package com.example.atomy_india.repository;

import com.example.atomy_india.model.ReviewVideo;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface ReviewVideoRepository extends MongoRepository<ReviewVideo, String> {
    List<ReviewVideo> findAllByOrderByCreatedAtDesc();
    List<ReviewVideo> findByProductIdOrderByCreatedAtDesc(String productId);
}
