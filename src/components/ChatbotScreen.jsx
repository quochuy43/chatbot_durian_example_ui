import React, { useState, useRef } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function ChatbotTest() {
    const [messages, setMessages] = useState([
        { sender: "bot", text: "Xin chào! Hãy gửi một tin nhắn để bắt đầu cuộc trò chuyện." },
    ]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const chatRef = useRef(null);

    // Cuộn xuống cuối khi có tin nhắn mới
    const scrollToBottom = () => {
        setTimeout(() => {
            chatRef.current?.scrollTo({
                top: chatRef.current.scrollHeight,
                behavior: "smooth",
            });
        }, 100);
    };

    // Gửi tin nhắn
    const sendMessage = async () => {
        const message = input.trim();
        if (!message) return;

        setMessages((prev) => [...prev, { sender: "user", text: message }]);
        setInput("");
        setLoading(true);

        const botMsg = { sender: "bot", text: "" };
        setMessages((prev) => [...prev, botMsg]);

        try {
            const response = await fetch("http://127.0.0.1:8000/chat/stream", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: "user3",
                    message,
                }),
            });

            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let fullText = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value, { stream: true });
                fullText += chunk;
                botMsg.text = fullText;
                setMessages((prev) => [...prev.slice(0, -1), { ...botMsg }]);
                scrollToBottom();
            }
        } catch (err) {
            setMessages((prev) => [
                ...prev,
                { sender: "error", text: "❌ Lỗi khi kết nối tới API: " + err.message },
            ]);
        } finally {
            setLoading(false);
            scrollToBottom();
        }
    };

    // Xóa chat
    const clearChat = () => {
        setMessages([{ sender: "bot", text: "Xin chào! Hãy gửi một tin nhắn để bắt đầu cuộc trò chuyện." }]);
    };

    return (
        <div className="flex flex-col items-center bg-gray-100 min-h-screen py-8">
            <div className="w-full max-w-2xl bg-white rounded-2xl shadow-lg p-6 flex flex-col">
                <h1 className="text-2xl font-bold text-center text-blue-600 mb-4">
                    💬 Test Chatbot Streaming (Markdown)
                </h1>

                <div
                    ref={chatRef}
                    className="flex-1 overflow-y-auto border border-gray-200 rounded-lg p-4 space-y-4"
                    style={{ height: "400px" }}
                >
                    {messages.map((msg, idx) => (
                        <div
                            key={idx}
                            className={`p-3 rounded-lg ${msg.sender === "user"
                                ? "bg-blue-500 text-white self-end text-right"
                                : msg.sender === "error"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-gray-100 text-gray-800"
                                }`}
                        >
                            {msg.sender === "user" ? (
                                <div><strong>Bạn:</strong> {msg.text}</div>
                            ) : msg.sender === "bot" ? (
                                <div>
                                    <strong>Bot:</strong>
                                    <div className="prose prose-sm max-w-none mt-1">
                                        <Markdown remarkPlugins={[remarkGfm]}>{msg.text}</Markdown>
                                    </div>
                                </div>
                            ) : (
                                <div>{msg.text}</div>
                            )}
                        </div>
                    ))}
                </div>

                <div className="flex mt-4 gap-2">
                    <input
                        type="text"
                        className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                        placeholder="Nhập tin nhắn của bạn..."
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                        disabled={loading}
                    />
                    <button
                        onClick={sendMessage}
                        disabled={loading}
                        className={`px-4 py-2 rounded-lg text-white ${loading ? "bg-gray-400" : "bg-blue-600 hover:bg-blue-700"
                            }`}
                    >
                        {loading ? "Đang gửi..." : "Gửi"}
                    </button>
                    <button
                        onClick={clearChat}
                        className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300"
                    >
                        Xóa
                    </button>
                </div>
            </div>
        </div>
    );
}
