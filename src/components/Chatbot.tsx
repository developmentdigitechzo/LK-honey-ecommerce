
"use client";

import { useState } from "react";

type Message = {
  text: string;
  sender: "user" | "bot";
};

const answers: { keywords: string[]; reply: string }[] = [
  {
    keywords: ["hello", "hi", "hey"],
    reply: "Hello! Welcome to LK Honey Products. How can I help you today?",
  },
  {
    keywords: ["eucalyptus"],
    reply: "Eucalyptus Honey is available in 500g for ₹750 and 1kg for ₹1,499.",
  },
  {
    keywords: ["wild forest", "forest honey"],
    reply: "Wild Forest Honey is available in 500g for ₹850 and 1kg for ₹1,700.",
  },
  {
    keywords: ["saffron", "kashmir"],
    reply: "Kashmir Saffron Honey is available in 500g for ₹950 and 1kg for ₹1,900.",
  },
  {
    keywords: ["mixed nuts", "nuts"],
    reply: "Honey Mixed Nuts are available in a 350g pack. Please contact us for pricing.",
  },
  {
    keywords: ["price", "cost"],
    reply: "Our honey prices start at ₹750. Ask me about a particular product for its price.",
  },
  {
    keywords: ["contact", "support"],
    reply: "Welcome! Please use the contact page on our website to reach the LK Honey Products team.",
  },
  {
    keywords: ["delivery", "shipping"],
    reply: "Please contact our team through the website for delivery availability and charges.",
  },
];

function getBotReply(message: string): string {
  const input = message.toLowerCase();

  const match = answers.find((item) =>
    item.keywords.some((keyword) => input.includes(keyword))
  );

  return (
    match?.reply ??
    "Thank you for contacting LK Honey Products! Please ask me about our honey products, prices, delivery or support."
  );
}

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      text: "Hello! Welcome to LK Honey Products. How can I help you?",
      sender: "bot",
    },
  ]);

  function sendMessage() {
    const message = input.trim();

    if (!message) return;

    setMessages((previous) => [
      ...previous,
      { text: message, sender: "user" },
      { text: getBotReply(message), sender: "bot" },
    ]);

    setInput("");
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {isOpen && (
        <div className="mb-3 flex h-[430px] w-[340px] max-w-[calc(100vw-40px)] flex-col overflow-hidden rounded-xl border bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-amber-600 p-4 text-white">
            <div>
              <h3 className="font-semibold">LK Honey Assistant</h3>
              <p className="text-xs">How can we help you?</p>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              aria-label="Close chatbot"
              className="text-xl"
            >
              ×
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-amber-50 p-3">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${
                  message.sender === "user"
                    ? "justify-end"
                    : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                    message.sender === "user"
                      ? "bg-amber-600 text-white"
                      : "bg-white text-gray-800 shadow-sm"
                  }`}
                >
                  {message.text}
                </div>
              </div>
            ))}
          </div>

          <form
            className="flex gap-2 border-t bg-white p-3"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage();
            }}
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Type your message..."
              className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
            />

            <button
              type="submit"
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm text-white"
            >
              Send
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? "Close chat" : "Open chat"}
        className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-600 text-2xl text-white shadow-lg hover:bg-amber-700"
      >
        {isOpen ? "×" : "💬"}
      </button>
    </div>
  );
}
