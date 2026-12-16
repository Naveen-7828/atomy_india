package com.example.atomy_india.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

import java.time.LocalDateTime;

@Document(collection = "distributor_hierarchy")
public class DistributorHierarchy {

    @Id
    private String id;

    @Field("distributor_id")
    private String distributorId;

    @Field("sponsor_distributor_id")
    private String sponsorDistributorId;

    @Field("sponsor_name")
    private String sponsorName;

    @Field("tree_position")
    private String treePosition; // LEFT, RIGHT, ROOT

    @Field("left_child_distributor_id")
    private String leftChildDistributorId;

    @Field("right_child_distributor_id")
    private String rightChildDistributorId;

    @Field("created_at")
    private LocalDateTime createdAt;

    @Field("updated_at")
    private LocalDateTime updatedAt;

    public DistributorHierarchy() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    public DistributorHierarchy(String distributorId) {
        this();
        this.id = distributorId;
        this.distributorId = distributorId;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getDistributorId() { return distributorId; }
    public void setDistributorId(String distributorId) { this.distributorId = distributorId; }

    public String getSponsorDistributorId() { return sponsorDistributorId; }
    public void setSponsorDistributorId(String sponsorDistributorId) { this.sponsorDistributorId = sponsorDistributorId; }

    public String getSponsorName() { return sponsorName; }
    public void setSponsorName(String sponsorName) { this.sponsorName = sponsorName; }

    public String getTreePosition() { return treePosition; }
    public void setTreePosition(String treePosition) { this.treePosition = treePosition; }

    public String getLeftChildDistributorId() { return leftChildDistributorId; }
    public void setLeftChildDistributorId(String leftChildDistributorId) { this.leftChildDistributorId = leftChildDistributorId; }

    public String getRightChildDistributorId() { return rightChildDistributorId; }
    public void setRightChildDistributorId(String rightChildDistributorId) { this.rightChildDistributorId = rightChildDistributorId; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
