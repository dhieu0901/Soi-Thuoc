'use client';

import { useState, useEffect, useRef } from 'react';
import CameraCapture from '../components/CameraCapture';
import ResultDisplay from '../components/ResultDisplay';
import LoadingState from '../components/LoadingState';
import ErrorMessage from '../components/ErrorMessage';
import VoiceChat from '../components/VoiceChat';
import { compressImage } from '../lib/imageUtils';
import { analyzeImage, askQuestion } from '../lib/api';
import { registerServiceWorker } from '../lib/registerPwa';
import { speak, stopSpeaking, startListening, stopListening, prepareSpeechPlayback } from '../lib/speech';

const INITIAL_ERROR_MESSAGE = 'Xin lỗi, tôi chưa đọc được ảnh này. Bạn thử chụp lại rõ hơn nhé?';
const DEMO_RESULT = {
  rawText: `PARACETAMOL 500mg
Uống 1 viên/lần.
Ngày uống 3 lần sau khi ăn.
Không uống quá 8 viên trong 24 giờ.
Nếu đau hoặc sốt kéo dài, hỏi bác sĩ hoặc dược sĩ.`,
  type: 'thuốc',
  explanation:
    'Đây là thuốc Paracetamol 500mg. Mỗi lần uống 1 viên, ngày uống 3 lần sau bữa ăn. Không uống quá 8 viên trong một ngày. Nếu vẫn đau hoặc sốt lâu, hãy hỏi bác sĩ hoặc dược sĩ.',
  keyPoints: [
    'Mỗi lần uống 1 viên.',
    'Một ngày uống 3 lần, sau khi ăn.',
    'Không uống quá 8 viên trong 24 giờ.',
    'Nếu chưa chắc, hỏi bác sĩ hoặc dược sĩ.',
  ],
};

export default function Home() {
  const [screen, setScreen] = useState('camera');
  const [lastFile, setLastFile] = useState(null);
  const [result, setResult] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [errorMessage, setErrorMessage] = useState(INITIAL_ERROR_MESSAGE);
  const [isAsking, setIsAsking] = useState(false);
  const [isListening, setIsListening] = useState(false);

  // Tránh đọc 2 câu chồng nhau & giữ tham chiếu trả lời mới nhất.
  const askingRef = useRef(false);

  // Dừng đọc khi rời trang.
  useEffect(() => () => stopSpeaking(), []);

  useEffect(() => {
    registerServiceWorker();
  }, []);

  // Chụp ảnh, nén, gọi GPT-4o Vision, hiện kết quả rồi tự đọc to (C01)
  const understandFile = async (file) => {
    if (!file) {
      setErrorMessage('Bạn hãy chụp hoặc chọn một ảnh trước nhé.');
      setScreen('error');
      return;
    }

    setLastFile(file);
    setScreen('loading');
    setChatMessages([]);
    stopSpeaking();

    try {
      const base64 = await compressImage(file);
      const data = await analyzeImage(base64); // { rawText, type, explanation, keyPoints }
      setResult(data);
      setScreen('result');
      speak(data.explanation); // C01: tự đọc giải thích ngay
    } catch (error) {
      setErrorMessage(error?.message || INITIAL_ERROR_MESSAGE);
      setScreen('error');
    }
  };

  const handleCapture = (file) => {
    prepareSpeechPlayback();
    void understandFile(file);
  };

  const handleDemo = () => {
    prepareSpeechPlayback();
    stopSpeaking();
    setLastFile(null);
    setResult(DEMO_RESULT);
    setChatMessages([
      {
        role: 'assistant',
        text: 'Đây là bản mẫu để bạn thử nhanh khi chưa có ảnh hoặc chưa cấu hình API key.',
      },
    ]);
    setScreen('result');
    speak(DEMO_RESULT.explanation);
  };

  const handleNewCapture = () => {
    stopSpeaking();
    setScreen('camera');
    setLastFile(null);
    setResult(null);
    setChatMessages([]);
    setErrorMessage(INITIAL_ERROR_MESSAGE);
  };

  const handleRetry = () => {
    prepareSpeechPlayback();
    void understandFile(lastFile);
  };

  // C01: bấm "Nghe lại" sẽ đọc lại phần giải thích.
  const handleListenAgain = () => {
    if (result?.explanation) {
      prepareSpeechPlayback();
      stopSpeaking();
      speak(result.explanation);
    }
  };

  // Hỏi đáp grounded rồi đọc to câu trả lời (voice-first).
  const sendQuestion = async (rawQuestion) => {
    const question = (rawQuestion || '').trim();
    if (!question || askingRef.current) return;

    askingRef.current = true;
    setChatMessages((prev) => [...prev, { role: 'user', text: question }]);
    setIsAsking(true);
    stopSpeaking();

    try {
      const { answer } = await askQuestion(question, result?.rawText || '');
      const text = answer || 'Tôi chưa trả lời được câu hỏi này. Bạn hỏi lại ngắn hơn nhé.';
      setChatMessages((prev) => [...prev, { role: 'assistant', text }]);
      speak(text);
    } catch (error) {
      const text = error?.message || 'Có lỗi khi trả lời. Bạn thử hỏi lại giúp tôi nhé.';
      setChatMessages((prev) => [...prev, { role: 'assistant', text }]);
      speak(text);
    } finally {
      askingRef.current = false;
      setIsAsking(false);
    }
  };

  const handleSendMessage = (text) => {
    prepareSpeechPlayback();
    void sendQuestion(text);
  };

  // C02: bấm mic để nghe câu hỏi tiếng Việt rồi gửi đi. Lỗi thì đọc to để người già nghe.
  const handleMicPress = async () => {
    if (isAsking) return;
    if (isListening) {
      stopListening();
      setIsListening(false);
      return;
    }

    prepareSpeechPlayback();
    stopSpeaking();
    setIsListening(true);
    try {
      const text = await startListening();
      setIsListening(false);
      if (text) await sendQuestion(text);
    } catch (error) {
      setIsListening(false);
      speak(error?.message || 'Tôi chưa nghe rõ, bạn thử lại nhé.');
    }
  };

  return (
    <>
      {screen === 'camera' && <CameraCapture onCapture={handleCapture} onDemo={handleDemo} />}

      {screen === 'loading' && <LoadingState message="Đang đọc ảnh bằng AI..." />}

      {screen === 'error' && (
        <ErrorMessage
          message={errorMessage}
          onRetry={handleRetry}
          onNewCapture={handleNewCapture}
        />
      )}

      {screen === 'result' && result && (
        <>
          <ResultDisplay
            rawText={result.rawText}
            type={result.type}
            explanation={result.explanation}
            keyPoints={result.keyPoints}
            onListenAgain={handleListenAgain}
            onNewCapture={handleNewCapture}
          />
          <VoiceChat
            messages={chatMessages}
            status={isListening ? 'listening' : isAsking ? 'answering' : 'idle'}
            onSendMessage={handleSendMessage}
            onMicPress={handleMicPress}
          />
        </>
      )}
    </>
  );
}
