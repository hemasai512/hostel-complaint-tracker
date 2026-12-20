package complaint;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ComplaintService {

    private static final Logger log = LoggerFactory.getLogger(ComplaintService.class);

    private final ComplaintRepository repository;

    public ComplaintService(ComplaintRepository repository) {
        this.repository = repository;
    }

    public List<Complaint> getAll() {
        log.info("Fetching all complaints");
        return repository.findAll();
    }

    public Complaint getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Complaint not found with id " + id));
    }

    public Complaint create(Complaint complaint) {
        complaint.setId(null);
        complaint.setStatus("Pending");
        complaint.setStudentName(normalizeRequiredText(complaint.getStudentName(), "Student name"));
        complaint.setRoomNumber(normalizeRequiredText(complaint.getRoomNumber(), "Room number"));
        complaint.setCategory(normalizeRequiredText(complaint.getCategory(), "Category"));
        complaint.setDescription(normalizeRequiredText(complaint.getDescription(), "Description"));
        Complaint saved = repository.save(complaint);
        log.info("Created complaint with id {}", saved.getId());
        return saved;
    }

    public Complaint update(Long id, Complaint updated) {
        Complaint existing = getById(id);
        existing.setStudentName(normalizeRequiredText(updated.getStudentName(), "Student name"));
        existing.setRoomNumber(normalizeRequiredText(updated.getRoomNumber(), "Room number"));
        existing.setCategory(normalizeRequiredText(updated.getCategory(), "Category"));
        existing.setDescription(normalizeRequiredText(updated.getDescription(), "Description"));
        if (updated.getStatus() != null) {
            existing.setStatus(updated.getStatus());
        }
        Complaint saved = repository.save(existing);
        log.info("Updated complaint with id {}", id);
        return saved;
    }

    private String normalizeRequiredText(String value, String fieldName) {
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalArgumentException(fieldName + " must not be blank");
        }
        return value.trim();
    }

    public void delete(Long id) {
        Complaint existing = getById(id);
        repository.delete(existing);
        log.info("Deleted complaint with id {}", id);
    }
}