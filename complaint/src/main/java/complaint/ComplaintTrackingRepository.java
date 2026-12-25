package complaint;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ComplaintTrackingRepository extends JpaRepository<ComplaintTracking, Long> {

    List<ComplaintTracking> findByComplaintIdOrderByCreatedAtAsc(Long complaintId);

    boolean existsByComplaintIdAndStage(Long complaintId, String stage);
}