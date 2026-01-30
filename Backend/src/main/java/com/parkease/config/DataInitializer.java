package com.parkease.config;

import com.parkease.model.*;
import com.parkease.repository.ParkingSlotRepository;
import com.parkease.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final ParkingSlotRepository parkingSlotRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        initializeAdminUser();
        initializeParkingSlots();
    }

    private void initializeAdminUser() {
        String adminEmail = "admin@example.com";
        if (!userRepository.existsByEmail(adminEmail)) {
            User admin = User.builder()
                    .name("Admin User")
                    .email(adminEmail)
                    .password(passwordEncoder.encode("Admin@123"))
                    .phone("0000000000")
                    .role(Role.ADMIN)
                    .vehicleNumber("ADMIN-001")
                    .vehicleType("N/A")
                    .build();
            userRepository.save(admin);
            log.info("Created admin user: {}", adminEmail);
        } else {
            // Update existing admin to ensure role is ADMIN and password is correct
            userRepository.findByEmail(adminEmail).ifPresent(user -> {
                boolean updated = false;
                if (user.getRole() != Role.ADMIN) {
                    user.setRole(Role.ADMIN);
                    updated = true;
                }
                // Always reset admin password to known value
                user.setPassword(passwordEncoder.encode("Admin@123"));
                userRepository.save(user);
                log.info("Updated admin user - role: ADMIN, password reset");
            });
        }
    }

    private void initializeParkingSlots() {
        // Only initialize if no slots exist
        if (parkingSlotRepository.count() == 0) {
            log.info("Initializing parking slots data...");
            List<ParkingSlot> slots = new ArrayList<>();

            // Create slots for Floor 1
            for (int i = 1; i <= 10; i++) {
                slots.add(ParkingSlot.builder()
                        .slotNumber("A" + String.format("%02d", i))
                        .slotType(SlotType.REGULAR)
                        .status(SlotStatus.AVAILABLE)
                        .floor("1")
                        .section("A")
                        .hourlyRate(5.0)
                        .build());
            }

            // Create slots for Floor 1, Section B
            for (int i = 1; i <= 10; i++) {
                slots.add(ParkingSlot.builder()
                        .slotNumber("B" + String.format("%02d", i))
                        .slotType(SlotType.REGULAR)
                        .status(i <= 3 ? SlotStatus.OCCUPIED : SlotStatus.AVAILABLE)
                        .floor("1")
                        .section("B")
                        .hourlyRate(5.0)
                        .build());
            }

            // Create motorcycle slots
            for (int i = 1; i <= 10; i++) {
                slots.add(ParkingSlot.builder()
                        .slotNumber("M" + String.format("%02d", i))
                        .slotType(SlotType.MOTORCYCLE)
                        .status(SlotStatus.AVAILABLE)
                        .floor("1")
                        .section("M")
                        .hourlyRate(2.0)
                        .build());
            }

            // Create compact slots
            for (int i = 1; i <= 5; i++) {
                slots.add(ParkingSlot.builder()
                        .slotNumber("C" + String.format("%02d", i))
                        .slotType(SlotType.COMPACT)
                        .status(i == 1 ? SlotStatus.MAINTENANCE : SlotStatus.AVAILABLE)
                        .floor("G")
                        .section("C")
                        .hourlyRate(4.0)
                        .build());
            }

            parkingSlotRepository.saveAll(slots);
            log.info("Created {} parking slots", slots.size());
        } else {
            log.info("Parking slots already exist, skipping initialization. Count: {}", parkingSlotRepository.count());
        }
    }
}
