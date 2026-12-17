import { createFileRoute } from "@tanstack/react-router";
import ContactPage from "../../landing/src/components/ContactPage";
import "../../landing/src/styles.css";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — AI Receptionist" },
      {
        name: "description",
        content:
          "Contact AI Receptionist for product information, demos, pricing, or a meeting for your clinic.",
      },
      { property: "og:title", content: "Contact — AI Receptionist" },
      {
        property: "og:description",
        content:
          "Send an inquiry about AI Receptionist for your clinic or practice.",
      },
    ],
  }),
  component: ContactRoutePage,
});

function ContactRoutePage() {
  return <ContactPage />;
}
