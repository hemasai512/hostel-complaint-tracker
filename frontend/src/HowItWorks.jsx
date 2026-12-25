import "./HowItWorks.css";

const steps = [
  {
    title: "Secure Login",
    text: "Sign in with your registered email or mobile number. New students can create an account in a few seconds.",
  },
  {
    title: "Raise a Complaint",
    text: "Submit your concern with your room number and a category such as water, electricity, Wi-Fi or cleaning. Each complaint is recorded instantly.",
  },
  {
    title: "Track the Progress",
    text: "Follow your complaint as it moves from Pending to In Progress to Resolved, with the latest status always visible.",
  },
];

function HowItWorks() {
  return (
    <section className="hiw-section">
      <h2 className="hiw-title">How It Works</h2>
      <div className="hiw-grid">
        {steps.map((step, index) => (
          <div
            className="hiw-card"
            key={index}
            style={{ animationDelay: `${index * 0.25}s` }}
          >
            <h3 className="hiw-step">Step {index + 1}.</h3>
            <h4 className="hiw-card-title">{step.title}</h4>
            <p className="hiw-text">{step.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default HowItWorks;