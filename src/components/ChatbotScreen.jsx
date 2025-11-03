import React, { useState, useRef, useEffect } from "react";  // ← Thêm useEffect cho cleanup URL
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function ChatbotTest() {
    const [messages, setMessages] = useState([
        { sender: "bot", text: "Xin chào! Hãy gửi một tin nhắn để bắt đầu cuộc trò chuyện." },
    ]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [pendingImage, setPendingImage] = useState(null);  // State cho preview image (URL + file ref)
    const chatRef = useRef(null);
    const fileInputRef = useRef(null);  // Ref cho file input

    // Cleanup URL khi unmount hoặc pending change (tránh memory leak)
    // Tức là khi mà upload ảnh, react tạo URL mới để hiển thị preview. Khi ảnh bị thay đổi hoặc component unmount, mình cần revoke URL cũ.
    useEffect(() => {
        return () => {
            if (pendingImage?.url) URL.revokeObjectURL(pendingImage.url);
        };
    }, [pendingImage]);

    // Cuộn xuống cuối khi có tin nhắn mới
    const scrollToBottom = () => {
        setTimeout(() => {
            chatRef.current?.scrollTo({
                top: chatRef.current.scrollHeight,
                behavior: "smooth",
            });
        }, 100);
    };

    // Preview ảnh khi upload (KHÔNG gửi API)
    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Cleanup old URL nếu có
        if (pendingImage?.url) URL.revokeObjectURL(pendingImage.url);

        // Tạo preview URL
        const imageUrl = URL.createObjectURL(file);

        // Lưu pending image (file để gửi sau, URL để preview)
        setPendingImage({ file, url: imageUrl });

        // Thêm message preview (pending) vào chat
        const previewMsg = {
            sender: "user",
            text: input.trim(),
            image: imageUrl,
            isPending: true  // Mark để update sau khi gửi
        };
        setMessages((prev) => [...prev, previewMsg]);
        scrollToBottom();
    };

    // Gửi tin nhắn (text + optional image)
    const sendMessage = async (messageText) => {
        const message = messageText || input.trim();
        const hasFile = pendingImage?.file;
        if (!message && !hasFile) return;

        // Finalize message
        const finalMessage = message || (hasFile ? "Hãy giới thiệu về" : "");

        // Nếu có pending message, update nó thành "sent" (remove isPending)
        let updatedMessages = [...messages];
        if (hasFile) {
            updatedMessages = updatedMessages.map((msg) =>
                msg.isPending ? { ...msg, isPending: false, text: finalMessage } : msg
            );
        } else {
            // Không file, add new user message bình thường
            updatedMessages.push({ sender: "user", text: finalMessage });
        }
        setMessages(updatedMessages);

        setInput("");  // Clear input
        setPendingImage(null);  // Clear pending sau gửi
        if (fileInputRef.current) fileInputRef.current.value = "";  // Clear file input
        setLoading(true);

        // ← FIX: Add botMsg với text loading ngay, KHÔNG rỗng. Không cần loading div riêng.
        const botMsg = { sender: "bot", text: "Đang suy nghĩ..." };
        updatedMessages.push(botMsg);
        setMessages(updatedMessages);
        scrollToBottom();

        try {
            const formData = new FormData();
            formData.append("user_id", "user321");
            formData.append("message", finalMessage);
            if (hasFile) formData.append("image", pendingImage.file);  // ← pendingImage.file vẫn OK vì clear sau

            const response = await fetch("http://127.0.0.1:8000/chat/stream", {
                method: "POST",
                body: formData,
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
                // ← FIX: Update botMsg trực tiếp (không slice, dùng updatedMessages để track)
                updatedMessages[updatedMessages.length - 1].text = fullText;
                setMessages([...updatedMessages]);
                scrollToBottom();
            }
        } catch (err) {
            // ← FIX: Replace botMsg bằng error (remove last, add error)
            const withoutBot = updatedMessages.slice(0, -1);
            setMessages([...withoutBot, { sender: "error", text: "❌ Lỗi khi gửi: " + err.message }]);
        } finally {
            setLoading(false);
            scrollToBottom();
        }
    };

    // Xóa chat
    const clearChat = () => {
        // ← FIX: Cleanup URL khi clear
        if (pendingImage?.url) URL.revokeObjectURL(pendingImage.url);
        setMessages([{ sender: "bot", text: "Xin chào! Hãy gửi một tin nhắn để bắt đầu cuộc trò chuyện." }]);
        setPendingImage(null);
        setInput("");
    };

    return (
        <div className="flex flex-col items-center bg-gray-100 min-h-screen py-8">
            <div className="w-full max-w-2xl bg-white rounded-2xl shadow-lg p-6 flex flex-col">
                <h1 className="text-2xl font-bold text-center text-blue-600 mb-4">
                    💬 Test Chatbot Streaming (với Image Preview)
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
                                } ${msg.isPending ? "opacity-60 border-dashed border-2 border-blue-300" : ""}`}  // Pending: mờ + dashed border
                        >
                            {msg.image ? (
                                <div>
                                    <strong>Bạn:</strong> {msg.text && <p>{msg.text}</p>}
                                    <img
                                        src={msg.image}
                                        alt="Preview"
                                        className="rounded-lg mt-2 max-h-48 mx-auto"
                                    />
                                    {msg.isPending && <p className="text-xs text-gray-500 mt-1">📝 Preview - Nhấn Gửi để xác nhận</p>}
                                </div>
                            ) : msg.sender === "user" ? (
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
                    {/* ← FIX: Bỏ loading div riêng biệt để tránh duplicate "Bot:" */}
                </div>

                {/* Input bar */}
                <div className="flex mt-4 gap-2">
                    <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={loading}
                        className="hidden"
                        id="imageUpload"
                        ref={fileInputRef}
                    />
                    <label
                        htmlFor="imageUpload"
                        className={`cursor-pointer px-3 py-2 rounded-lg text-white ${loading ? "bg-gray-400" : "bg-green-600 hover:bg-green-700"}`}
                    >
                        📷 Ảnh
                    </label>
                    <input
                        type="text"
                        className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                        placeholder={pendingImage ? "Nhập mô tả cho ảnh (ví dụ: bệnh gì, cách chữa)..." : "Nhập tin nhắn của bạn..."}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && !loading && sendMessage()}
                        disabled={loading}
                    />
                    <button
                        onClick={() => !loading && sendMessage()}
                        disabled={loading}
                        className={`px-4 py-2 rounded-lg text-white ${loading ? "bg-gray-400" : "bg-blue-600 hover:bg-blue-700"}`}
                    >
                        {loading ? "Đang gửi..." : "Gửi"}
                    </button>
                    <button
                        onClick={clearChat}
                        className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300"
                        disabled={loading}
                    >
                        Xóa
                    </button>
                </div>
            </div>
        </div>
    );
}