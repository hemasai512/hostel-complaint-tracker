package complaint;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ComplaintService {

    private static final Logger log = LoggerFactory.getLogger(ComplaintService.class);

    private final ComplaintRepository repository;
    private final ComplaintTrackingRepository trackingRepository;
    private final UserRepository userRepository;

    public ComplaintService(ComplaintRepository repository,
                            ComplaintTrackingRepository trackingRepository,
                            UserRepository userRepository) {
        this.repository = repository;
        this.trackingRepository = trackingRepository;
        this.userRepository = userRepository;
    }

    // Student view: only their own complaints.
    // (Without a userId it still returns everything, until the new frontend is ready.)
    public List<Complaint> getAll(Long userId) {
        if (userId == null) {
            return repository.findAllByOrderByCreatedAtDesc();
        }
        return repository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    public List<Complaint> getAllForAdmin(Long adminId) {
        requireAdmin(adminId);
        return repository.findAllByOrderByCreatedAtDesc();
    }

    public Complaint getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Complaint not found with id " + id));
    }

    public Complaint create(Complaint complaint) {
        complaint.setId(null);
        complaint.setStatus("Pending");
        complaint.setAssignedStaff(null);
        complaint.setResolutionRemarks(null);
        complaint.setCreatedAt(null);
        complaint.setStudentName(normalizeRequiredText(complaint.getStudentName(), "Student name"));
        complaint.setRoomNumber(normalizeRequiredText(complaint.getRoomNumber(), "Room number"));
        complaint.setCategory(normalizeRequiredText(complaint.getCategory(), "Category"));
        complaint.setDescription(normalizeRequiredText(complaint.getDescription(), "Description"));

        String title = complaint.getTitle() == null ? "" : complaint.getTitle().trim();
        complaint.setTitle(title.isEmpty() ? complaint.getCategory() : title);
        String img = complaint.getImageData();
        if (img == null || img.isBlank()) {
            complaint.setImageData(null);
        } else if (!img.startsWith("data:image/jpeg;base64,") || img.length() > 1_500_000) {
            throw new IllegalArgumentException("Image must be a JPEG picture under 1 MB");
        }
        Complaint saved = repository.save(complaint);
        addTracking(saved.getId(), "SUBMITTED", "Complaint submitted successfully.", saved.getStudentName());
        log.info("Created complaint with id {}", saved.getId());
        return saved;
    }

    // Student edit. The status is NOT changed here; only admin actions change it.
    public Complaint update(Long id, Complaint updated) {
        Complaint existing = getById(id);
        existing.setStudentName(normalizeRequiredText(updated.getStudentName(), "Student name"));
        existing.setRoomNumber(normalizeRequiredText(updated.getRoomNumber(), "Room number"));
        existing.setCategory(normalizeRequiredText(updated.getCategory(), "Category"));
        existing.setDescription(normalizeRequiredText(updated.getDescription(), "Description"));
        if (updated.getTitle() != null && !updated.getTitle().trim().isEmpty()) {
            existing.setTitle(updated.getTitle().trim());
        }
        Complaint saved = repository.save(existing);
        log.info("Updated complaint with id {}", id);
        return saved;
    }

    public void delete(Long id) {
        Complaint existing = getById(id);
        trackingRepository.deleteAll(trackingRepository.findByComplaintIdOrderByCreatedAtAsc(id));
        repository.delete(existing);
        log.info("Deleted complaint with id {}", id);
    }

    // ---------- Admin actions ----------

    public Complaint assign(Long id, Long adminId, String staffName) {
        User admin = requireAdmin(adminId);
        Complaint c = getById(id);
        String staff = normalizeRequiredText(staffName, "Staff name");
        if ("Resolved".equals(c.getStatus())) {
            throw new IllegalArgumentException("This complaint is already resolved");
        }
        c.setAssignedStaff(staff);
        c.setStatus("In Progress");
        Complaint saved = repository.save(c);
        addTracking(id, "ASSIGNED", "Complaint assigned to " + staff + ".", admin.getName());
        return saved;
    }

    public Complaint markOnTheWay(Long id, Long adminId, String message) {
        User admin = requireAdmin(adminId);
        Complaint c = getById(id);
        if ("Resolved".equals(c.getStatus())) {
            throw new IllegalArgumentException("This complaint is already resolved");
        }
        if (c.getAssignedStaff() == null) {
            throw new IllegalArgumentException("Assign a staff member before marking on the way");
        }
        if (trackingRepository.existsByComplaintIdAndStage(id, "ON_THE_WAY")) {
            throw new IllegalArgumentException("Already marked as on the way");
        }
        String text = (message == null || message.trim().isEmpty())
                ? "Assigned staff is on the way to resolve your complaint."
                : message.trim();
        addTracking(id, "ON_THE_WAY", text, admin.getName());
        return c;
    }

    public Complaint resolve(Long id, Long adminId, String remarks) {
        User admin = requireAdmin(adminId);
        Complaint c = getById(id);
        if ("Resolved".equals(c.getStatus())) {
            throw new IllegalArgumentException("This complaint is already resolved");
        }
        if (c.getAssignedStaff() == null) {
            throw new IllegalArgumentException("Assign a staff member before resolving");
        }
        String clean = (remarks == null) ? null : remarks.trim();
        if (clean != null && clean.length() > 500) {
            throw new IllegalArgumentException("Remarks must be at most 500 characters");
        }
        c.setResolutionRemarks((clean == null || clean.isEmpty()) ? null : clean);
        c.setStatus("Resolved");
        Complaint saved = repository.save(c);
        addTracking(id, "RESOLVED", "Your complaint has been successfully resolved.", admin.getName());
        return saved;
    }

    // ---------- Tracking ----------

    public List<ComplaintTracking> getTracking(Long id, Long userId) {
        Complaint c = getById(id);
        User u = (userId == null) ? null : userRepository.findById(userId).orElse(null);
        boolean isAdmin = u != null && "ADMIN".equals(u.getRole());
        boolean isOwner = userId != null && userId.equals(c.getUserId());
        if (!isAdmin && !isOwner) {
            throw new ForbiddenException("You cannot view this complaint's tracking.");
        }
        return trackingRepository.findByComplaintIdOrderByCreatedAtAsc(id);
    }

    // ---------- Helpers ----------

    private User requireAdmin(Long adminId) {
        User u = (adminId == null) ? null : userRepository.findById(adminId).orElse(null);
        if (u == null || !"ADMIN".equals(u.getRole())) {
            throw new ForbiddenException("Only an admin can do this.");
        }
        return u;
    }

    private void addTracking(Long complaintId, String stage, String message, String updatedBy) {
        trackingRepository.save(new ComplaintTracking(complaintId, stage, message, updatedBy));
    }

    private String normalizeRequiredText(String value, String fieldName) {
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalArgumentException(fieldName + " must not be blank");
        }
        return value.trim();
    }
}