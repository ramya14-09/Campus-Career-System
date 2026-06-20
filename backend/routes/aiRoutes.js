const express = require('express');
const auth = require('../middleware/auth');
const multer = require('multer');
const Resume = require('../models/Resume');
const CareerRoadmap = require('../models/CareerRoadmap');
const aiService = require('../services/aiService');

const router = express.Router();

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/',
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, DOC, DOCX, and TXT are allowed.'));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Get sample job postings
router.get('/jobs', async (req, res) => {
  try {
    const jobs = aiService.getSampleJobPostings();
    res.json(jobs);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Analyze resume against job
router.post('/analyze', auth, async (req, res) => {
  try {
    const { jobPostingId, jobData } = req.body;
    
    const resume = await Resume.findOne({ userId: req.userId });
    if (!resume) {
      return res.status(404).json({ message: 'Resume not found. Please upload your resume first.' });
    }

    const jobPosting = jobData || aiService.getSampleJobPostings().find(j => j._id === jobPostingId);
    if (!jobPosting) {
      return res.status(404).json({ message: 'Job posting not found' });
    }

    const analysis = aiService.analyzeResume(resume, jobPosting);
    res.json(analysis);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Generate career roadmap
router.post('/roadmap', auth, async (req, res) => {
  try {
    const { jobPostingId, jobData } = req.body;

    const resume = await Resume.findOne({ userId: req.userId });
    if (!resume) {
      return res.status(404).json({ message: 'Resume not found. Please upload your resume first.' });
    }

    const jobPosting = jobData || aiService.getSampleJobPostings().find(j => j._id === jobPostingId);
    if (!jobPosting) {
      return res.status(404).json({ message: 'Job posting not found' });
    }

    const analysis = aiService.analyzeResume(resume, jobPosting);
    const roadmap = aiService.generateRoadmap(resume, jobPosting, analysis);

    const savedRoadmap = await CareerRoadmap.create({
      userId: req.userId,
      jobPostingId,
      ...roadmap
    });

    res.status(201).json(savedRoadmap);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get user roadmaps
router.get('/roadmaps', auth, async (req, res) => {
  try {
    const roadmaps = await CareerRoadmap.find({ userId: req.userId });
    res.json(roadmaps);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Upload resume file (authenticated)
router.post('/resume/upload', auth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Create resume from uploaded file (authenticated user)
    const fileName = req.file.originalname;
    const mockResume = {
      userId: req.userId,
      skills: ['Problem Solving', 'Communication', 'Team Work', 'Time Management'],
      experience: [
        {
          company: 'Current Company',
          position: 'Professional',
          duration: '1-3 years',
          description: 'Uploaded from file: ' + fileName
        }
      ],
      education: [
        {
          institution: 'University',
          degree: 'Bachelor',
          field: 'Computer Science',
          year: 2024
        }
      ],
      projects: [
        {
          title: 'Project from file',
          description: 'Details from uploaded file: ' + fileName,
          technologies: ['JavaScript', 'React'],
          link: '#'
        }
      ],
      certifications: ['File Upload Certificate'],
      fileUrl: req.file.filename,
      fileName: fileName
    };

    let resume = await Resume.findOne({ userId: req.userId });
    if (resume) {
      Object.assign(resume, mockResume);
      resume.updatedAt = new Date();
    } else {
      resume = new Resume(mockResume);
    }

    await resume.save();
    // Also generate roadmaps for sample job postings for convenience
    const jobPostings = aiService.getSampleJobPostings();
    const roadmaps = {};
    jobPostings.forEach(j => {
      const analysis = aiService.analyzeResume(resume, j);
      roadmaps[j._id] = aiService.generateRoadmap(resume, j, analysis);
    });

    res.status(201).json({ resume, roadmaps });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Public upload endpoint (no auth) - will not persist resume but returns generated roadmaps
router.post('/resume/upload-public', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const fileName = req.file.originalname;
    const mockResume = {
      skills: ['Problem Solving', 'Communication', 'Team Work', 'Time Management'],
      experience: [
        {
          company: 'Current Company',
          position: 'Professional',
          duration: '1-3 years',
          description: 'Uploaded from file: ' + fileName
        }
      ],
      education: [
        {
          institution: 'University',
          degree: 'Bachelor',
          field: 'Computer Science',
          year: 2024
        }
      ],
      projects: [
        {
          title: 'Project from file',
          description: 'Details from uploaded file: ' + fileName,
          technologies: ['JavaScript', 'React'],
          link: '#'
        }
      ],
      certifications: ['File Upload Certificate'],
      fileUrl: req.file.filename,
      fileName: fileName
    };

    // Generate roadmaps for sample job postings (do not persist resume)
    const jobPostings = aiService.getSampleJobPostings();
    const roadmaps = {};
    jobPostings.forEach(j => {
      const analysis = aiService.analyzeResume(mockResume, j);
      roadmaps[j._id] = aiService.generateRoadmap(mockResume, j, analysis);
    });

    res.status(201).json({ resume: mockResume, roadmaps });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Upload/Update resume (text form)
router.post('/resume', auth, async (req, res) => {
  try {
    const { skills, experience, education, projects, certifications } = req.body;

    let resume = await Resume.findOne({ userId: req.userId });
    if (resume) {
      resume.skills = skills;
      resume.experience = experience;
      resume.education = education;
      resume.projects = projects;
      resume.certifications = certifications;
      resume.updatedAt = new Date();
    } else {
      resume = new Resume({
        userId: req.userId,
        skills,
        experience,
        education,
        projects,
        certifications
      });
    }

    await resume.save();
    res.status(201).json(resume);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get user resume
router.get('/resume', auth, async (req, res) => {
  try {
    const resume = await Resume.findOne({ userId: req.userId });
    if (!resume) {
      return res.status(404).json({ message: 'Resume not found' });
    }
    res.json(resume);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;
