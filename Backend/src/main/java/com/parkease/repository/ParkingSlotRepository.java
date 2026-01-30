package com.parkease.repository;

import com.parkease.model.ParkingSlot;
import com.parkease.model.SlotStatus;
import com.parkease.model.SlotType;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ParkingSlotRepository extends MongoRepository<ParkingSlot, String> {
    
    Optional<ParkingSlot> findBySlotNumber(String slotNumber);
    
    List<ParkingSlot> findByStatus(SlotStatus status);
    
    List<ParkingSlot> findBySlotType(SlotType slotType);
    
    List<ParkingSlot> findByStatusAndSlotType(SlotStatus status, SlotType slotType);
    
    List<ParkingSlot> findByFloor(String floor);
    
    long countByStatus(SlotStatus status);
}
