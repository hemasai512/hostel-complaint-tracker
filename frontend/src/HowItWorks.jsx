import { useEffect, useRef, useState } from "react";
import "./HowItWorks.css";

const ICONS = {
  user: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M19 8v6M22 11h-6" />
    </>
  ),
  file: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M12 11v6M9 14h6" />
    </>
  ),
  activity: <path d="M3 12h4l3-8 4 16 3-8h4" />,
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </>
  ),
  list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  users: (
    <>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  truck: (
    <>
      <path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z" />
      <circle cx="5.5" cy="18.5" r="2.5" />
      <circle cx="18.5" cy="18.5" r="2.5" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),
};

const residentSteps = [
  {
    icon: "user",
    title: "Create an account or log in",
    text: "Sign up with your name, email and phone number, or log in to your existing account.",
  },
  {
    icon: "file",
    title: "Submit a hostel complaint",
    text: "Pick a category, enter your room number and describe the problem.",
  },
  {
    icon: "activity",
    title: "Track the complaint status",
    text: "Follow it from Pending to In Progress to Resolved.",
  },
  {
    icon: "bell",
    title: "Receive updates when the complaint is resolved",
    text: "Your timeline shows when staff were assigned and the fix was done, with their remarks.",
  },
];

const adminSteps = [
  {
    icon: "list",
    title: "Review every complaint",
    text: "See each complaint with its category, room and status in one list.",
  },
  {
    icon: "users",
    title: "Assign the appropriate staff",
    text: "Choose the team that matches the category, such as plumbing or electrical.",
  },
  {
    icon: "truck",
    title: "Update complaint progress",
    text: "Mark staff as on the way so residents know help is coming.",
  },
  {
    icon: "check",
    title: "Resolve complaints with remarks",
    text: "Close the complaint and note what was done. Residents see it on their timeline.",
  },
];

export function BrandMark({ size = 40 }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role="img"
      aria-label="Hostel Complaint Tracker logo"
    >
      <rect width="40" height="40" rx="10" />
      <path d="M12 19.5 20 12l8 7.5V28a1 1 0 0 1-1 1H13a1 1 0 0 1-1-1z" />
      <path d="m16.5 23 2.5 2.5 4.5-5" />
    </svg>
  );
}

function StepList({ steps }) {
  return (
    <ol className="hiw-steps">
      {steps.map((step, index) => (
        <li key={step.title} style={{ "--i": index }}>
          <span className="hiw-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">{ICONS[step.icon]}</svg>
          </span>
          <div className="hiw-step-body">
            <div className="hiw-step-title">{step.title}</div>
            <p className="hiw-step-text">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

// Becomes true once the section scrolls into view, so its entrance animation plays then.
// People who prefer reduced motion (or old browsers) see it straight away.
function useReveal() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(
    () =>
      typeof window === "undefined" ||
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -8% 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return [ref, visible];
}

// variant "compact": the resident steps, as the summary beside the welcome text
// variant "full": the centred How It Works section with both cards
function FullSection() {
  const [ref, visible] = useReveal();

  return (
    <div ref={ref} className={visible ? "hiw-full is-visible" : "hiw-full"}>
      <header className="hiw-section-head">
        <h2 id="how-it-works-title" tabIndex={-1}>How It Works</h2>
        <p>
          Residents report problems and follow their progress. Administrators assign staff and
          close complaints, and every step appears on the resident's timeline.
        </p>
      </header>

      <div className="hiw-roles">
        <section className="hiw-role" aria-labelledby="hiw-residents">
          <h3 id="hiw-residents">For Residents</h3>
          <p className="hiw-role-sub">Report a problem and follow it until it is fixed.</p>
          <StepList steps={residentSteps} />
        </section>
        <section className="hiw-role" aria-labelledby="hiw-admins">
          <h3 id="hiw-admins">For Administrators</h3>
          <p className="hiw-role-sub">Manage every complaint from one dashboard.</p>
          <StepList steps={adminSteps} />
        </section>
      </div>
    </div>
  );
}

function HowItWorks({ variant = "full" }) {
  if (variant === "compact") {
    return <StepList steps={residentSteps} />;
  }
  return <FullSection />;
}

export default HowItWorks;