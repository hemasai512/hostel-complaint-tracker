package complaint;

import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ComplaintServiceTest {

    private final ComplaintRepository repository = mock(ComplaintRepository.class);
    private final ComplaintTrackingRepository trackingRepository = mock(ComplaintTrackingRepository.class);
    private final UserRepository userRepository = mock(UserRepository.class);
    private final ComplaintService service =
            new ComplaintService(repository, trackingRepository, userRepository);

    @Test
    void createTrimsRequiredTextAndSetsPendingStatus() {
        Complaint complaint = validComplaint();
        complaint.setStudentName("  Alice  ");
        complaint.setRoomNumber("  101  ");
        complaint.setCategory("  Water  ");
        complaint.setDescription("  Leaking tap  ");

        when(repository.save(any(Complaint.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Complaint saved = service.create(complaint);

        assertEquals("Alice", saved.getStudentName());
        assertEquals("101", saved.getRoomNumber());
        assertEquals("Water", saved.getCategory());
        assertEquals("Leaking tap", saved.getDescription());
        assertEquals("Pending", saved.getStatus());
        verify(repository).save(saved);
    }

    @Test
    void createSavesFirstTrackingRow() {
        Complaint complaint = validComplaint();

        when(repository.save(any(Complaint.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.create(complaint);

        verify(trackingRepository).save(any(ComplaintTracking.class));
    }

    @Test
    void createRejectsBlankRequiredText() {
        Complaint complaint = validComplaint();
        complaint.setRoomNumber("   ");

        assertThrows(IllegalArgumentException.class, () -> service.create(complaint));
    }

    @Test
    void updateTrimsRequiredText() {
        Complaint existing = validComplaint();
        existing.setId(7L);
        Complaint update = validComplaint();
        update.setStudentName("  Bob  ");
        update.setRoomNumber("  202  ");
        update.setCategory("  Electrical  ");
        update.setDescription("  Light not working  ");
        User admin = new User();
        admin.setEmail("admin@hostel.com");
        admin.setRole("ADMIN");

        when(repository.findById(7L)).thenReturn(Optional.of(existing));
        when(repository.save(any(Complaint.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(userRepository.findById(9L)).thenReturn(Optional.of(admin));

        Complaint saved = service.update(7L, 9L, update);

        assertEquals("Bob", saved.getStudentName());
        assertEquals("202", saved.getRoomNumber());
        assertEquals("Electrical", saved.getCategory());
        assertEquals("Light not working", saved.getDescription());
    }

    @Test
    void updateRejectsNonAdmin() {
        User student = new User();
        student.setRole("STUDENT");
        when(userRepository.findById(2L)).thenReturn(Optional.of(student));

        assertThrows(ForbiddenException.class, () -> service.update(7L, 2L, validComplaint()));
    }

    @Test
    void deleteRejectsNonAdmin() {
        User student = new User();
        student.setRole("STUDENT");
        when(userRepository.findById(2L)).thenReturn(Optional.of(student));

        assertThrows(ForbiddenException.class, () -> service.delete(7L, 2L));
    }

    @Test
    void assignRejectsNonAdmin() {
        User student = new User();
        student.setRole("STUDENT");
        when(userRepository.findById(2L)).thenReturn(Optional.of(student));

        assertThrows(ForbiddenException.class, () -> service.assign(7L, 2L, "Plumbing Staff"));
    }

    @Test
    void assignRejectsAdminRoleForNonAdminEmail() {
        User otherAdmin = new User();
        otherAdmin.setEmail("someone@example.com");
        otherAdmin.setRole("ADMIN");
        when(userRepository.findById(2L)).thenReturn(Optional.of(otherAdmin));

        assertThrows(ForbiddenException.class, () -> service.assign(7L, 2L, "Plumbing Staff"));
    }

    private Complaint validComplaint() {
        Complaint complaint = new Complaint();
        complaint.setStudentName("Student");
        complaint.setRoomNumber("100");
        complaint.setCategory("Water");
        complaint.setDescription("Tap is leaking");
        return complaint;
    }
}