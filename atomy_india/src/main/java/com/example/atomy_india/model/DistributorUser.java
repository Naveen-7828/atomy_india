package com.example.atomy_india.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Document(collection = "distributors")
public class DistributorUser {

    @Id
    private String distributorId; // e.g. "DIST-600001" or "DIST-110001"

    @Field("ficd_id")
    private String ficdId; // Sequential display & login ID, e.g. "FICD10001"

    @Field("business_name")
    private String businessName;

    @Field("contact_person")
    private String contactPerson;

    private String email;

    private String phone;

    @Field("password_hash")
    private String passwordHash;

    @Field("assigned_pincodes")
    private List<String> assignedPincodes = new ArrayList<>();

    @Field("primary_pincode")
    private String primaryPincode;

    @Field("hub_address")
    private String hubAddress;

    private String city;

    private String state;

    @Field("gst_number")
    private String gstNumber;

    @Field("commission_rate")
    private Double commissionRate = 8.5;

    @Field("territory_fee")
    private BigDecimal territoryFee = BigDecimal.valueOf(15000);

    private String status = "ACTIVE"; // ACTIVE | SUSPENDED | PENDING

    private String role = "DISTRIBUTOR_ADMIN";

    @Field("distributor_role")
    private String distributorRole = "PRIMARY_MANAGER"; // PRIMARY_MANAGER | SUB_DISTRIBUTOR

    @Field("parent_hub_id")
    private String parentHubId; // e.g. "DIST-635002"

    @Field("parent_hub_name")
    private String parentHubName;

    @Field("on_leave")
    private boolean onLeave = false;

    @Field("delegated_to_id")
    private String delegatedToId;

    @Field("delegated_to_name")
    private String delegatedToName;

    @Field("leave_reason")
    private String leaveReason;

    @Field("default_courier_partner")
    private String defaultCourierPartner = "Blue Dart Express";

    @Field("doorstep_delivery_enabled")
    private Boolean doorstepDeliveryEnabled = true;

    @Field("hub_pickup_enabled")
    private Boolean hubPickupEnabled = true;

    @Field("low_stock_threshold")
    private Integer lowStockThreshold = 10;

    @Field("dispatch_sla")
    private String dispatchSla = "Within 24-48 Hours";

    @Field("delivery_duration")
    private String deliveryDuration = "1 – 2 Days";

    @Field("referred_by_distributor_id")
    private String referredByDistributorId;

    @Field("referred_by_name")
    private String referredByName;

    @Field("tree_position")
    private String treePosition; // "LEFT" | "RIGHT"

    @Field("left_child_distributor_id")
    private String leftChildDistributorId;

    @Field("right_child_distributor_id")
    private String rightChildDistributorId;

    @Field("initial_stock_completed")
    private Boolean initialStockCompleted;

    @Field("personal_pv")
    private Long personalPv = 0L;

    @Field("dealership_rank")
    private String dealershipRank = "Member";

    @Field("mastership_rank")
    private String mastershipRank = "Qualifying";

    @Field("created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    @Field("updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();

    public DistributorUser() {}

    public DistributorUser(String distributorId, String businessName, String contactPerson,
                           String email, String phone, String primaryPincode, String city, String state) {
        this.distributorId = distributorId;
        this.businessName = businessName;
        this.contactPerson = contactPerson;
        this.email = email;
        this.phone = phone;
        this.primaryPincode = primaryPincode;
        if (primaryPincode != null) {
            this.assignedPincodes.add(primaryPincode);
        }
        this.city = city;
        this.state = state;
        this.status = "ACTIVE";
        this.role = "DISTRIBUTOR_ADMIN";
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    public String getDistributorId() { return distributorId; }
    public void setDistributorId(String distributorId) { this.distributorId = distributorId; }

    public String getFicdId() { return ficdId; }
    public void setFicdId(String ficdId) { this.ficdId = ficdId; }

    public String getBusinessName() { return businessName; }
    public void setBusinessName(String businessName) { this.businessName = businessName; }

    public String getContactPerson() { return contactPerson; }
    public void setContactPerson(String contactPerson) { this.contactPerson = contactPerson; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public List<String> getAssignedPincodes() { return assignedPincodes; }
    public void setAssignedPincodes(List<String> assignedPincodes) { this.assignedPincodes = assignedPincodes; }

    public String getPrimaryPincode() { return primaryPincode; }
    public void setPrimaryPincode(String primaryPincode) { this.primaryPincode = primaryPincode; }

    public String getHubAddress() { return hubAddress; }
    public void setHubAddress(String hubAddress) { this.hubAddress = hubAddress; }

    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }

    public String getState() { return state; }
    public void setState(String state) { this.state = state; }

    public String getGstNumber() { return gstNumber; }
    public void setGstNumber(String gstNumber) { this.gstNumber = gstNumber; }

    public Double getCommissionRate() { return commissionRate; }
    public void setCommissionRate(Double commissionRate) { this.commissionRate = commissionRate; }

    public BigDecimal getTerritoryFee() { return territoryFee; }
    public void setTerritoryFee(BigDecimal territoryFee) { this.territoryFee = territoryFee; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public String getDistributorRole() { return distributorRole; }
    public void setDistributorRole(String distributorRole) { this.distributorRole = distributorRole; }

    public String getParentHubId() { return parentHubId; }
    public void setParentHubId(String parentHubId) { this.parentHubId = parentHubId; }

    public String getParentHubName() { return parentHubName; }
    public void setParentHubName(String parentHubName) { this.parentHubName = parentHubName; }

    public String getEffectiveHubId() {
        if (parentHubId != null && !parentHubId.trim().isEmpty()) {
            return parentHubId.trim();
        }
        return distributorId;
    }

    public boolean isOnLeave() { return onLeave; }
    public void setOnLeave(boolean onLeave) { this.onLeave = onLeave; }

    public String getDelegatedToId() { return delegatedToId; }
    public void setDelegatedToId(String delegatedToId) { this.delegatedToId = delegatedToId; }

    public String getDelegatedToName() { return delegatedToName; }
    public void setDelegatedToName(String delegatedToName) { this.delegatedToName = delegatedToName; }

    public String getLeaveReason() { return leaveReason; }
    public void setLeaveReason(String leaveReason) { this.leaveReason = leaveReason; }

    public String getDefaultCourierPartner() { return defaultCourierPartner != null ? defaultCourierPartner : "Blue Dart Express"; }
    public void setDefaultCourierPartner(String defaultCourierPartner) { this.defaultCourierPartner = defaultCourierPartner; }

    public Boolean getDoorstepDeliveryEnabled() { return doorstepDeliveryEnabled != null ? doorstepDeliveryEnabled : true; }
    public void setDoorstepDeliveryEnabled(Boolean doorstepDeliveryEnabled) { this.doorstepDeliveryEnabled = doorstepDeliveryEnabled; }

    public Boolean getHubPickupEnabled() { return hubPickupEnabled != null ? hubPickupEnabled : true; }
    public void setHubPickupEnabled(Boolean hubPickupEnabled) { this.hubPickupEnabled = hubPickupEnabled; }

    public Integer getLowStockThreshold() { return lowStockThreshold != null ? lowStockThreshold : 10; }
    public void setLowStockThreshold(Integer lowStockThreshold) { this.lowStockThreshold = lowStockThreshold; }

    public String getDispatchSla() { return dispatchSla != null ? dispatchSla : "Within 24-48 Hours"; }
    public void setDispatchSla(String dispatchSla) { this.dispatchSla = dispatchSla; }

    public String getDeliveryDuration() { return deliveryDuration != null ? deliveryDuration : "1 – 2 Days"; }
    public void setDeliveryDuration(String deliveryDuration) { this.deliveryDuration = deliveryDuration; }

    public String getReferredByDistributorId() { return referredByDistributorId; }
    public void setReferredByDistributorId(String referredByDistributorId) { this.referredByDistributorId = referredByDistributorId; }

    public String getReferredByName() { return referredByName; }
    public void setReferredByName(String referredByName) { this.referredByName = referredByName; }

    public String getTreePosition() { return treePosition; }
    public void setTreePosition(String treePosition) { this.treePosition = treePosition; }

    public String getLeftChildDistributorId() { return leftChildDistributorId; }
    public void setLeftChildDistributorId(String leftChildDistributorId) { this.leftChildDistributorId = leftChildDistributorId; }

    public String getRightChildDistributorId() { return rightChildDistributorId; }
    public void setRightChildDistributorId(String rightChildDistributorId) { this.rightChildDistributorId = rightChildDistributorId; }

    public Boolean getInitialStockCompleted() { return initialStockCompleted != null ? initialStockCompleted : true; }
    public void setInitialStockCompleted(Boolean initialStockCompleted) { this.initialStockCompleted = initialStockCompleted; }

    public Long getPersonalPv() { return personalPv != null ? personalPv : 0L; }
    public void setPersonalPv(Long personalPv) { this.personalPv = personalPv; }

    public String getDealershipRank() { return dealershipRank != null ? dealershipRank : "Member"; }
    public void setDealershipRank(String dealershipRank) { this.dealershipRank = dealershipRank; }

    public String getMastershipRank() { return mastershipRank != null ? mastershipRank : "Qualifying"; }
    public void setMastershipRank(String mastershipRank) { this.mastershipRank = mastershipRank; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}

