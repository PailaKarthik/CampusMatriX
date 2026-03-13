/**
 * PublishModal Component
 * 
 * Modal for publishing project and showing public link
 * - Calls API to generate public link
 * - Shows generated link with copy option
 * - Share via email and embed options
 */

import React, { useState } from 'react'
import { GhostButton, PrimaryButton } from '@/components/ui'
import { projectApi } from '@/api'

function PublishModal({ projectId, projectName, onClose }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [publicLink, setPublicLink] = useState(null)
  const [copied, setCopied] = useState(false)

  // Handle publish project
  const handlePublish = async () => {
    if (publicLink) {
      // Already published
      return
    }

    setLoading(true)
    setError(null)

    try {
      const response = await projectApi.publishProject(projectId)
      if (!response.success) {
        setError(response.error || 'Failed to publish project. Please try again.')
        return
      }

      // Backend returns: { token, public_url }
      const publicUrl = response.data?.public_url || response.data?.publicUrl

      if (!publicUrl) {
        setError('Publish succeeded but no public link was returned')
        return
      }

      setPublicLink(publicUrl)
    } catch (err) {
      console.error('Error publishing project:', err)
      setError('Failed to publish project. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Copy link to clipboard
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Error copying link:', err)
      setError('Failed to copy link')
    }
  }

  // Handle share via email
  const handleShareEmail = () => {
    const subject = `Check out: ${projectName}`
    const emailBody = `I'd like to share this campus map with you:\n\n${publicLink}`
    const mailtoLink = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(emailBody)}`
    window.location.href = mailtoLink
  }

  // Handle get embed code
  const handleGetEmbedCode = () => {
    const embedCode = `<iframe src="${publicLink}" width="100%" height="600" frameborder="0" allowfullscreen></iframe>`
    navigator.clipboard.writeText(embedCode)
    alert('Embed code copied to clipboard!')
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-900 rounded-lg shadow-lg border border-gray-700 w-full max-w-md">
        {/* Header */}
        <div className="bg-gray-800 border-b border-gray-700 p-4 flex justify-between items-center">
          <h2 className="text-lg font-bold text-gray-100">Publish & Share</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-200 text-xl font-bold"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Project Info */}
          <div className="bg-gray-800 rounded p-4">
            <p className="text-sm text-gray-400">Project Name</p>
            <p className="text-lg font-semibold text-gray-100 mt-1">{projectName}</p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-900 border border-red-700 rounded p-3">
              <p className="text-sm text-red-200">{error}</p>
            </div>
          )}

          {/* Publish Button */}
          {!publicLink && (
            <PrimaryButton
              onClick={handlePublish}
              disabled={loading}
              className="w-full"
            >
              {loading ? 'Publishing...' : 'Generate Public Link'}
            </PrimaryButton>
          )}

          {/* Public Link Section */}
          {publicLink && (
            <div className="space-y-4">
              {/* Success Message */}
              <div className="bg-green-900 border border-green-700 rounded p-3">
                <p className="text-sm text-green-200">✓ Project published successfully!</p>
              </div>

              {/* Link Display */}
              <div className="bg-gray-800 rounded p-4 border border-gray-700">
                <p className="text-xs text-gray-400 mb-2">Public Link</p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={publicLink}
                    readOnly
                    className="flex-1 bg-gray-900 border border-gray-600 rounded px-3 py-2 text-sm text-gray-300 font-mono"
                  />
                  <button
                    onClick={handleCopyLink}
                    className={`px-3 py-2 rounded text-sm font-semibold transition-colors ${
                      copied
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-700 hover:bg-gray-600 text-gray-200'
                    }`}
                  >
                    {copied ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              {/* QR Code Placeholder */}
              <div className="bg-gray-800 rounded p-4 border border-gray-700">
                <p className="text-xs text-gray-400 mb-3">QR Code</p>
                <div className="w-full h-48 bg-gray-900 border border-gray-700 rounded flex items-center justify-center text-gray-500 text-sm">
                  QR Code will appear here
                </div>
              </div>

              {/* Share Options */}
              <div className="space-y-3">
                <PrimaryButton
                  onClick={handleShareEmail}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  📧 Share via Email
                </PrimaryButton>

                <button
                  onClick={handleGetEmbedCode}
                  className="w-full px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm font-semibold rounded transition-colors"
                >
                  &lt;/&gt; Get Embed Code
                </button>
              </div>

              {/* Access Info */}
              <div className="bg-gray-800 rounded p-3 text-xs text-gray-400 space-y-1">
                <p>✓ Public access enabled</p>
                <p>✓ Anyone with the link can view</p>
                <p>✓ No login required</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-gray-800 border-t border-gray-700 p-4">
          <GhostButton onClick={onClose} className="w-full">
            {publicLink ? 'Close' : 'Cancel'}
          </GhostButton>
        </div>
      </div>
    </div>
  )
}

export default PublishModal
