import React, { useState, useEffect } from 'react';
import { apiCall } from '../api';

function CareerAnalysis() {
  const [jobs, setJobs] = useState([]);
  const [resume, setResume] = useState(null);
  const [showFileUpload, setShowFileUpload] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [roadmaps, setRoadmaps] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchJobs();
    fetchResume();
  }, []);

  const fetchJobs = async () => {
    try {
      const data = await apiCall('/ai/jobs');
      setJobs(data);
    } catch (error) {
      setError('Failed to load job postings');
    }
  };

  const fetchResume = async () => {
    try {
      const data = await apiCall('/ai/resume');
      setResume(data);
    } catch (error) {
      console.log('No resume found');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleUploadFile = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select a file to upload');
      return;
    }
    try {
      setLoading(true);
      const formData = new FormData();
      formData.append('file', selectedFile);
      
      const baseApi = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
      const response = await fetch(`${baseApi}/ai/resume/upload-public`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error('Failed to upload file');
      }

      const resData = await response.json();
      const uploadedResume = resData.resume || resData;
      setResume(uploadedResume);
      setRoadmaps(resData.roadmaps || {});
      setShowFileUpload(false);
      setSelectedFile(null);
      setError(null);
    } catch (error) {
      setError('Failed to upload file: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeJob = async (jobId) => {
    if (!resume) {
      setError('Please upload a file first');
      return;
    }
    try {
      setLoading(true);
      const data = await apiCall('/ai/analyze', 'POST', { jobPostingId: jobId });
      setAnalysis(data);
      setRoadmaps({});
    } catch (error) {
      setError('Failed to analyze file');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateRoadmap = async (jobId) => {
    if (!resume) {
      setError('Please upload a file first');
      return;
    }
    try {
      setLoading(true);
      const data = await apiCall('/ai/roadmap', 'POST', { jobPostingId: jobId });
      setRoadmaps(prev => ({ ...prev, [jobId]: data }));
    } catch (error) {
      setError('Failed to generate roadmap');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="career-analysis">
      <h2>🎯 AI Career Analysis & Roadmap Generator</h2>
      {error && <div className="error">{error}</div>}

      {/* File Upload Section */}
      <div className="resume-section">
        <h3>📄 Your File</h3>
        {resume ? (
          <div className="resume-card">
            <p><strong>Skills:</strong> {resume.skills.join(', ')}</p>
            <p><strong>Experience:</strong> {resume.experience.length} positions</p>
            <p><strong>Education:</strong> {resume.education.length} degrees</p>
            <button onClick={() => setShowFileUpload(true)}>Upload New File</button>
          </div>
        ) : (
          <button onClick={() => setShowFileUpload(true)}>Upload File</button>
        )}
      </div>

      {/* File Upload Form */}
      {showFileUpload && (
        <form onSubmit={handleUploadFile} className="resume-form">
          <h4>Upload File</h4>
          <div className="file-input-group">
            <label htmlFor="file-input">Select a file (PDF, DOC, DOCX, TXT):</label>
            <input
              id="file-input"
              type="file"
              accept=".pdf,.doc,.docx,.txt"
              onChange={handleFileChange}
              required
            />
            {selectedFile && <p className="file-name">Selected: {selectedFile.name}</p>}
          </div>
          <button type="submit" disabled={loading || !selectedFile}>{loading ? 'Uploading...' : 'Upload File'}</button>
          <button type="button" onClick={() => { setShowFileUpload(false); setSelectedFile(null); }}>Cancel</button>
        </form>
      )}

      {/* Job Postings Section */}
      <div className="jobs-section">
        <h3>💼 Job Opportunities</h3>
        <div className="list-container">
          {jobs.map(job => (
            <div key={job._id} className="card job-card">
              <h4>{job.title}</h4>
              <p><strong>Company:</strong> {job.company}</p>
              <p><strong>Description:</strong> {job.description}</p>
              <p><strong>Required Skills:</strong> {job.requiredSkills.join(', ')}</p>
              <p><strong>Experience:</strong> {job.experience}</p>
              <p><strong>Salary:</strong> {job.salary}</p>
              <p><strong>Location:</strong> {job.location}</p>
              <div className="job-actions">
                <button onClick={() => handleAnalyzeJob(job._id)} disabled={loading}>
                  Analyze Match
                </button>
                <button onClick={() => handleGenerateRoadmap(job._id)} disabled={loading}>
                  Generate Roadmap
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Analysis Section */}
      {analysis && (
        <div className="analysis-section">
          <h3>📊 Resume Analysis</h3>
          <div className="analysis-card">
            <h4>Match Score: {analysis.matchPercentage}%</h4>
            <p>{analysis.summary}</p>
            
            <h5>✅ Matched Skills ({analysis.matchedSkills.length})</h5>
            <p>{analysis.matchedSkills.join(', ') || 'None'}</p>

            <h5>❌ Missing Skills ({analysis.missingSkills.length})</h5>
            <p>{analysis.missingSkills.join(', ') || 'None'}</p>

            <h5>⭐ Additional Skills</h5>
            <p>{analysis.strengthSkills.join(', ') || 'None'}</p>
          </div>
        </div>
      )}

      {/* Roadmaps Section (one per job) */}
      {roadmaps && Object.keys(roadmaps).length > 0 && (
        <div className="roadmaps-section">
          <h3>🛣️ Generated Roadmaps</h3>
          <div className="list-container">
            {Object.entries(roadmaps).map(([jobId, rm]) => {
              const job = jobs.find(j => j._id === jobId) || {};
              return (
                <div key={jobId} className="roadmap-card">
                  <h4>{job.title || rm.targetRole} {job.company ? ` - ${job.company}` : ''}</h4>
                  <p><strong>Target Role:</strong> {rm.targetRole}</p>
                  <p><strong>Current Level:</strong> {rm.currentLevel}</p>
                  <p><strong>Match Percentage:</strong> {rm.matchPercentage}%</p>

                  <h4>Recommendations</h4>
                  <div className="recommendations">
                    {rm.recommendations.map((rec, idx) => (
                      <div key={idx} className="recommendation">
                        <p><strong>{rec.skill}</strong> - Priority: {rec.priority}</p>
                        <p>Resources: {rec.resources.join(', ')}</p>
                        <p>Time: {rec.estimatedTime}</p>
                      </div>
                    ))}
                  </div>

                  <h4>Learning Phases</h4>
                  <div className="phases">
                    {rm.roadmapSteps.map((step, idx) => (
                      <div key={idx} className="phase">
                        <h5>Phase {step.phase}: {step.title}</h5>
                        <p>{step.description}</p>
                        <p><strong>Duration:</strong> {step.duration}</p>
                        <p><strong>Activities:</strong></p>
                        <ul>
                          {step.activities.map((activity, i) => <li key={i}>{activity}</li>)}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default CareerAnalysis;
