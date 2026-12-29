package com.example.atomy_india.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Document(collection = "hub_purchase_orders")
public class HubPurchaseOrder {

    @Id
    private String id;

    @Field("purchase_order_id")
    private String purchaseOrderId;

    @Field("distributor_id")
    private String distributorId;

    @Field("distributor_name")
    private String distributorName;

    @Field("hub_name")
    private String hubName;

    @Field("primary_pincode")
    private String primaryPincode;

    private List<HubPurchaseItem> items = new ArrayList<>();

    @Field("total_amount")
    private BigDecimal totalAmount = BigDecimal.ZERO;

    @Field("payment_method")
    private String paymentMethod = "ONLINE_UPI";

    @Field("payment_status")
    private String paymentStatus = "PAID";

    @Field("payment_reference")
    private String paymentReference;

    private String status = "COMPLETED";

    @Field("purchased_at")
    private LocalDateTime purchasedAt = LocalDateTime.now();

    @Field("fulfillment_mode")
    private String fulfillmentMode = "CENTRAL_HUB_PICKUP";

    @Field("central_hub_name")
    private String centralHubName;

    @Field("central_hub_location")
    private String centralHubLocation;

    @Field("central_hub_timings")
    private String centralHubTimings;

    @Field("central_hub_contact")
    private String centralHubContact;

    @Field("pickup_code")
    private String pickupCode;

    @Field("pickup_status")
    private String pickupStatus = "READY_FOR_PICKUP";

    @Field("pickup_notes")
    private String pickupNotes;

    public static class HubPurchaseItem {
        private String productId;
        private String productName;
        private String productImage;
        private int quantity;
        private BigDecimal unitDpPrice = BigDecimal.ZERO;
        private BigDecimal lineTotal = BigDecimal.ZERO;

        public String getProductId() { return productId; }
        public void setProductId(String productId) { this.productId = productId; }

        public String getProductName() { return productName; }
        public void setProductName(String productName) { this.productName = productName; }

        public String getProductImage() { return productImage; }
        public void setProductImage(String productImage) { this.productImage = productImage; }

        public int getQuantity() { return quantity; }
        public void setQuantity(int quantity) { this.quantity = quantity; }

        public BigDecimal getUnitDpPrice() { return unitDpPrice; }
        public void setUnitDpPrice(BigDecimal unitDpPrice) { this.unitDpPrice = unitDpPrice; }

        public BigDecimal getLineTotal() { return lineTotal; }
        public void setLineTotal(BigDecimal lineTotal) { this.lineTotal = lineTotal; }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getPurchaseOrderId() { return purchaseOrderId; }
    public void setPurchaseOrderId(String purchaseOrderId) { this.purchaseOrderId = purchaseOrderId; }

    public String getDistributorId() { return distributorId; }
    public void setDistributorId(String distributorId) { this.distributorId = distributorId; }

    public String getDistributorName() { return distributorName; }
    public void setDistributorName(String distributorName) { this.distributorName = distributorName; }

    public String getHubName() { return hubName; }
    public void setHubName(String hubName) { this.hubName = hubName; }

    public String getPrimaryPincode() { return primaryPincode; }
    public void setPrimaryPincode(String primaryPincode) { this.primaryPincode = primaryPincode; }

    public List<HubPurchaseItem> getItems() { return items; }
    public void setItems(List<HubPurchaseItem> items) { this.items = items; }

    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal totalAmount) { this.totalAmount = totalAmount; }

    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }

    public String getPaymentStatus() { return paymentStatus; }
    public void setPaymentStatus(String paymentStatus) { this.paymentStatus = paymentStatus; }

    public String getPaymentReference() { return paymentReference; }
    public void setPaymentReference(String paymentReference) { this.paymentReference = paymentReference; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getPurchasedAt() { return purchasedAt; }
    public void setPurchasedAt(LocalDateTime purchasedAt) { this.purchasedAt = purchasedAt; }

    public String getFulfillmentMode() { return fulfillmentMode; }
    public void setFulfillmentMode(String fulfillmentMode) { this.fulfillmentMode = fulfillmentMode; }

    public String getCentralHubName() { return centralHubName; }
    public void setCentralHubName(String centralHubName) { this.centralHubName = centralHubName; }

    public String getCentralHubLocation() { return centralHubLocation; }
    public void setCentralHubLocation(String centralHubLocation) { this.centralHubLocation = centralHubLocation; }

    public String getCentralHubTimings() { return centralHubTimings; }
    public void setCentralHubTimings(String centralHubTimings) { this.centralHubTimings = centralHubTimings; }

    public String getCentralHubContact() { return centralHubContact; }
    public void setCentralHubContact(String centralHubContact) { this.centralHubContact = centralHubContact; }

    public String getPickupCode() { return pickupCode; }
    public void setPickupCode(String pickupCode) { this.pickupCode = pickupCode; }

    public String getPickupStatus() { return pickupStatus; }
    public void setPickupStatus(String pickupStatus) { this.pickupStatus = pickupStatus; }

    public String getPickupNotes() { return pickupNotes; }
    public void setPickupNotes(String pickupNotes) { this.pickupNotes = pickupNotes; }
}
