import { useCallback, useEffect, useRef, useState } from 'react';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Explore from './pages/Explore';
import History from './pages/History';
import About from './pages/About';
import {
  analyzeImage,
  checkHealth,
  clearChatSession,
  deleteUploadedImage,
  detectObjects,
  resolveUploadUrl,
  sendFollowUp,
  triggerModelLoad,
  uploadSatelliteImage,
} from './services/api';

export default function App() {
  const [activePage, setActivePage] = useState('home');
  const [backendStatus, setBackendStatus] = useState(null);

  // Active satellite analysis state shared across Dashboard & Explore
  const [uploadedImage, setUploadedImage] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');

  // Chat & results state
  const [messages, setMessages] = useState([]);
  const [latestResult, setLatestResult] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [chatError, setChatError] = useState('');
  const [questionInput, setQuestionInput] = useState('');

  // Optional ML object detection state
  const [detectionsResult, setDetectionsResult] = useState(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectError, setDetectError] = useState('');

  const objectUrlRef = useRef(null);

  // Revoke object URL on unmount or replace
  const clearLocalUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  useEffect(() => () => clearLocalUrl(), []);

  // Poll backend health status gracefully
  const pollHealth = useCallback(async () => {
    try {
      const data = await checkHealth();
      setBackendStatus({ online: true, ...data });
    } catch {
      setBackendStatus({ online: false });
    }
  }, []);

  useEffect(() => {
    pollHealth();
    const timer = setInterval(pollHealth, 10000);
    return () => clearInterval(timer);
  }, [pollHealth]);

  const handleUploadFile = async (file) => {
    setIsUploading(true);
    setUploadError('');
    setUploadSuccess('');
    setChatError('');
    setDetectError('');
    setDetectionsResult(null);

    try {
      const data = await uploadSatelliteImage(file);
      clearLocalUrl();
      const localUrl = URL.createObjectURL(file);
      objectUrlRef.current = localUrl;

      setUploadedImage({
        image_id: data.image_id,
        previewUrl: resolveUploadUrl(data.preview_url),
        localPreviewUrl: localUrl,
        metadata: data.metadata,
        spectral: data.spectral,
      });
      setSessionId(data.session_id);
      setMessages([]);
      setLatestResult(null);
      setUploadSuccess(data.message || 'Satellite image uploaded successfully!');
      pollHealth();
      return data;
    } catch (err) {
      setUploadError(err.message || 'Failed to upload satellite image.');
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveImage = async () => {
    const existingId = uploadedImage?.image_id;
    clearLocalUrl();
    setUploadedImage(null);
    setSessionId(null);
    setMessages([]);
    setLatestResult(null);
    setDetectionsResult(null);
    setUploadSuccess('');
    setUploadError('');
    setChatError('');
    setDetectError('');
    setQuestionInput('');

    if (existingId) {
      try {
        await deleteUploadedImage(existingId);
      } catch {
        // Ignore cleanup errors if server already discarded image
      }
    }
  };

  const handleAskQuestion = async (rawQuestion, imageOverride = null) => {
    const question = (rawQuestion || '').trim();
    const targetImg = imageOverride || uploadedImage;
    if (!targetImg) {
      setChatError('Please upload a satellite image first.');
      return;
    }
    if (!question) {
      setChatError('Please enter a natural language question.');
      return;
    }

    setChatError('');
    setIsAnalyzing(true);
    setQuestionInput('');

    const optimisticId = `temp-${Date.now()}`;
    const optimisticMsg = {
      id: optimisticId,
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };
    const isFollowUpTurn = !imageOverride && messages.length > 0 && Boolean(sessionId);
    setMessages((prev) => (imageOverride ? [optimisticMsg] : [...prev, optimisticMsg]));

    try {
      let data;
      if (isFollowUpTurn) {
        data = await sendFollowUp({
          sessionId,
          imageId: targetImg.image_id,
          question,
        });
      } else {
        data = await analyzeImage({
          imageId: targetImg.image_id,
          question,
          sessionId: imageOverride ? null : sessionId,
        });
      }

      setSessionId(data.session_id);
      setMessages(data.conversation_history || []);
      setLatestResult(data);
      pollHealth();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setChatError(err.message || 'AI analysis failed. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleClearChat = async () => {
    const sid = sessionId;
    setMessages([]);
    setLatestResult(null);
    setChatError('');
    if (sid) {
      try {
        await clearChatSession(sid);
      } catch {
        // ignore
      }
    }
  };

  const handleClearResults = () => {
    setLatestResult(null);
  };

  const handleNewAnalysis = async () => {
    await handleRemoveImage();
  };

  const handleRunDetection = async () => {
    if (!uploadedImage?.image_id) return;
    setIsDetecting(true);
    setDetectError('');
    try {
      const data = await detectObjects({
        imageId: uploadedImage.image_id,
      });
      setDetectionsResult(data);
    } catch (err) {
      setDetectError(err.message || 'Object detection failed.');
    } finally {
      setIsDetecting(false);
    }
  };

  const handlePreloadModel = async () => {
    try {
      await triggerModelLoad();
      pollHealth();
    } catch {
      // ignore
    }
  };

  const handleLoadSample = async (file, presetQuestion = '') => {
    setActivePage('dashboard');
    const uploaded = await handleUploadFile(file);
    if (uploaded && presetQuestion) {
      setQuestionInput(presetQuestion);
      await handleAskQuestion(presetQuestion, {
        image_id: uploaded.image_id,
        previewUrl: resolveUploadUrl(uploaded.preview_url),
        metadata: uploaded.metadata,
        spectral: uploaded.spectral,
      });
    }
  };

  return (
    <div className="space-bg flex min-h-screen flex-col text-slate-100">
      <Navbar
        activePage={activePage}
        onNavigate={setActivePage}
        backendStatus={backendStatus}
      />

      <main className="flex-1">
        {activePage === 'home' && <Home onNavigate={setActivePage} />}

        {activePage === 'dashboard' && (
          <Dashboard
            backendStatus={backendStatus}
            uploadedImage={uploadedImage}
            isUploading={isUploading}
            uploadError={uploadError}
            uploadSuccess={uploadSuccess}
            messages={messages}
            latestResult={latestResult}
            isAnalyzing={isAnalyzing}
            chatError={chatError}
            questionInput={questionInput}
            setQuestionInput={setQuestionInput}
            detectionsResult={detectionsResult}
            isDetecting={isDetecting}
            detectError={detectError}
            onUploadFile={handleUploadFile}
            onRemoveImage={handleRemoveImage}
            onAskQuestion={(q) => handleAskQuestion(q)}
            onClearChat={handleClearChat}
            onClearResults={handleClearResults}
            onNewAnalysis={handleNewAnalysis}
            onRunDetection={handleRunDetection}
            onPreloadModel={handlePreloadModel}
            onOpenExplore={() => setActivePage('explore')}
          />
        )}

        {activePage === 'explore' && <Explore onLoadSample={handleLoadSample} />}
        {activePage === 'history' && <History />}
        {activePage === 'about' && <About />}
      </main>

      <footer className="border-t border-sky-400/10 bg-[#030715]/85 py-6 text-center text-xs text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
          <p>
            <span className="font-display font-semibold text-white">SatQuery AI</span> — Ask
            Questions. Explore Earth. Discover Insights.
          </p>
          <p className="text-slate-500">
            Powered by React, FastAPI, PyTorch, Hugging Face Transformers &amp; OpenCV
          </p>
        </div>
      </footer>
    </div>
  );
}
