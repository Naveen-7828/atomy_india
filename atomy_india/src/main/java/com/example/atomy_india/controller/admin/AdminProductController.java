package com.example.atomy_india.controller.admin;

import com.example.atomy_india.model.Product;
import com.example.atomy_india.service.AdminService;
import com.example.atomy_india.websocket.LiveSyncWebSocketHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/products")
@CrossOrigin(origins = "*")
public class AdminProductController {

    @Autowired
    private AdminService adminService;

    @Autowired
    private LiveSyncWebSocketHandler liveSyncWebSocketHandler;

    @PostMapping
    public ResponseEntity<Product> createProduct(@RequestBody Product product) {
        Product saved = adminService.saveOrUpdateProduct(product);
        liveSyncWebSocketHandler.broadcast("PRODUCT_UPDATED");
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Product> updateProduct(
            @PathVariable String id,
            @RequestBody Product product) {
        product.setId(id);
        Product saved = adminService.saveOrUpdateProduct(product);
        liveSyncWebSocketHandler.broadcast("PRODUCT_UPDATED");
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deactivateProduct(@PathVariable String id) {
        adminService.deleteOrDeactivateProduct(id);
        liveSyncWebSocketHandler.broadcast("PRODUCT_UPDATED");
        return ResponseEntity.noContent().build();
    }
}
