package com.parkease.service;

import com.parkease.model.ParkingSlot;
import com.parkease.model.SlotStatus;
import com.parkease.model.SlotType;
import com.parkease.repository.ParkingSlotRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class ParkingSlotService {

    private final ParkingSlotRepository parkingSlotRepository;

    public List<ParkingSlot> findAll() {
        return parkingSlotRepository.findAll();
    }

    public Optional<ParkingSlot> findById(String id) {
        return parkingSlotRepository.findById(id);
    }

    public Optional<ParkingSlot> findBySlotNumber(String slotNumber) {
        return parkingSlotRepository.findBySlotNumber(slotNumber);
    }

    public List<ParkingSlot> findAvailableSlots() {
        return parkingSlotRepository.findByStatus(SlotStatus.AVAILABLE);
    }

    public List<ParkingSlot> findBySlotType(SlotType slotType) {
        return parkingSlotRepository.findBySlotType(slotType);
    }

    public List<ParkingSlot> findAvailableByType(SlotType slotType) {
        return parkingSlotRepository.findByStatusAndSlotType(SlotStatus.AVAILABLE, slotType);
    }

    public ParkingSlot save(ParkingSlot parkingSlot) {
        if (parkingSlot.getStatus() == null) {
            parkingSlot.setStatus(SlotStatus.AVAILABLE);
        }
        return parkingSlotRepository.save(parkingSlot);
    }

    public void deleteById(String id) {
        parkingSlotRepository.deleteById(id);
    }

    public long countByStatus(SlotStatus status) {
        return parkingSlotRepository.countByStatus(status);
    }

    public ParkingSlot updateStatus(String id, SlotStatus status) {
        ParkingSlot slot = parkingSlotRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Parking slot not found"));
        slot.setStatus(status);
        return parkingSlotRepository.save(slot);
    }
}
