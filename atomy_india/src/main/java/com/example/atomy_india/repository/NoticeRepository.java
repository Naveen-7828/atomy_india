package com.example.atomy_india.repository;

import com.example.atomy_india.model.Notice;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface NoticeRepository extends MongoRepository<Notice, String> {
    List<Notice> findByStatusIgnoreCase(String status);
}
