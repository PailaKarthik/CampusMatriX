/**
 * Create Project Modal
 * 
 * Modal dialog for creating new projects with form validation.
 * Integrates with projectApi to POST /projects and updates Redux store.
 */

import React, { useState } from 'react'
import { useDispatch } from 'react-redux'
import { addProject } from '@/features/project/projectSlice'
import { projectApi } from '@/api'
import { Input, PrimaryButton, GhostButton } from '@/components/ui'

function CreateProjectModal({ isOpen, onClose, onSuccess }) {
  const dispatch = useDispatch()
  const [formData, setFormData] = useState({
    title: '',
    canvas_width: 800,
    canvas_height: 600,
  })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const validateForm = () => {
    const newErrors = {}
    
    if (!formData.title.trim()) {
      newErrors.title = 'Project title is required'
    } else if (formData.title.trim().length < 3) {
      newErrors.title = 'Project title must be at least 3 characters'
    }
    
    const width = parseInt(formData.canvas_width)
    const height = parseInt(formData.canvas_height)
    
    if (isNaN(width) || width < 400 || width > 4000) {
      newErrors.canvas_width = 'Width must be between 400 and 4000'
    }
    
    if (isNaN(height) || height < 300 || height > 3000) {
      newErrors.canvas_height = 'Height must be between 300 and 3000'
    }
    
    return newErrors
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    
    // Clear error for this field as user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }
    
    // Clear submit error
    if (submitError) {
      setSubmitError('')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    const newErrors = validateForm()
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }
    
    setLoading(true)
    setSubmitError('')
    
    try {
      const projectData = {
        title: formData.title.trim(),
        canvas_width: parseInt(formData.canvas_width),
        canvas_height: parseInt(formData.canvas_height),
      }
      
      const response = await projectApi.createProject(projectData)
      
      if (response.success) {
        // Add to Redux store
        dispatch(addProject(response.data))
        
        // Reset form
        setFormData({
          title: '',
          canvas_width: 800,
          canvas_height: 600,
        })
        setErrors({})
        
        // Close modal and call success callback
        if (onSuccess) {
          onSuccess(response.data)
        }
        onClose()
      } else {
        setSubmitError(response.error || 'Failed to create project')
      }
    } catch (error) {
      setSubmitError('Error creating project: ' + error.message)
      console.error('Create project error:', error)
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <>
      {/* Modal Backdrop */}
      <div 
        className="fixed inset-0 bg-black/60 z-40 transition-opacity"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div 
          className="bg-panel border border-border rounded-xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="sticky top-0 bg-panel border-b border-border px-6 py-4 flex justify-between items-center">
            <h2 className="text-xl font-bold text-primary">Create New Project</h2>
            <button
              onClick={onClose}
              className="text-text-muted hover:text-primary transition text-2xl leading-none"
            >
              ×
            </button>
          </div>
          
          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Submit Error */}
            {submitError && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                <p className="text-red-400 text-sm">{submitError}</p>
              </div>
            )}
            
            {/* Project Title */}
            <Input
              label="Project Title"
              name="title"
              placeholder="e.g., Campus Map - Building A"
              value={formData.title}
              onChange={handleChange}
              error={errors.title}
              disabled={loading}
              required
            />
            
            {/* Canvas Dimensions */}
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Canvas Width (px)"
                name="canvas_width"
                type="number"
                value={formData.canvas_width}
                onChange={handleChange}
                error={errors.canvas_width}
                disabled={loading}
                min="400"
                max="4000"
              />
              <Input
                label="Canvas Height (px)"
                name="canvas_height"
                type="number"
                value={formData.canvas_height}
                onChange={handleChange}
                error={errors.canvas_height}
                disabled={loading}
                min="300"
                max="3000"
              />
            </div>
            
            {/* Dimension Presets */}
            <div className="space-y-2">
              <p className="text-xs text-text-muted font-medium">Quick Presets:</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Small', w: 600, h: 400 },
                  { label: 'Medium', w: 800, h: 600 },
                  { label: 'Large', w: 1200, h: 800 },
                ].map(preset => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({
                        ...prev,
                        canvas_width: preset.w,
                        canvas_height: preset.h,
                      }))
                      if (errors.canvas_width || errors.canvas_height) {
                        setErrors(prev => ({
                          ...prev,
                          canvas_width: '',
                          canvas_height: '',
                        }))
                      }
                    }}
                    disabled={loading}
                    className="px-3 py-2 text-xs bg-surface border border-border rounded hover:border-blue-primary hover:bg-blue-primary/10 text-text-muted hover:text-primary transition disabled:opacity-50"
                  >
                    {preset.label}
                    <span className="block text-xs text-text-dim">
                      {preset.w}×{preset.h}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            
            {/* Actions */}
            <div className="flex gap-3 pt-4">
              <GhostButton
                onClick={onClose}
                disabled={loading}
                full
              >
                Cancel
              </GhostButton>
              <PrimaryButton
                type="submit"
                loading={loading}
                full
              >
                Create Project
              </PrimaryButton>
            </div>
            
            <p className="text-xs text-text-muted text-center">
              Project created with default empty canvas. Edit blocks after creation.
            </p>
          </form>
        </div>
      </div>
    </>
  )
}

export default CreateProjectModal
