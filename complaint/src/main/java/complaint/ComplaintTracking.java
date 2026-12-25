package complaint;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "complaint_tracking")
public class ComplaintTracking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long complaintId;

    // SUBMITTED, ASSIGNED, ON_THE_WAY or RESOLVED
    private String stage;

    private String message;

    private String updatedBy;

    private Instant createdAt;

    @PrePersist
    public void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public ComplaintTracking() {}

    public ComplaintTracking(Long complaintId, String stage, String message, String updatedBy) {
        this.complaintId = complaintId;
        this.stage = stage;
        this.message = message;
        this.updatedBy = updatedBy;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getComplaintId() { return complaintId; }
    public void setComplaintId(Long complaintId) { this.complaintId = complaintId; }

    public String getStage() { return stage; }
    public void setStage(String stage) { this.stage = stage; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}