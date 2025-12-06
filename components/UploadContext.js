"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

const UploadContext = createContext(null)

const defaultSettings = {
	quality: 'preview',
	background: 'transparent',
	format: 'png'
}

const generateId = () => {
	if (typeof crypto !== 'undefined' && crypto.randomUUID) {
		return crypto.randomUUID()
	}
	return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const isBlobUrl = (value) => typeof value === 'string' && value.startsWith('blob:')

function createUploadEntry(file) {
	return {
		id: generateId(),
		file,
		name: file.name,
		size: file.size,
		type: file.type,
		previewUrl: URL.createObjectURL(file),
		resultUrl: null,
		resultOriginalUrl: null,
		resultBlob: null,
		resultOriginalBlob: null,
		resultDataUrl: null,
		resultOriginalDataUrl: null,
		status: 'pending',
		error: '',
		settings: { ...defaultSettings }
	}
}

export function UploadProvider({ children }) {
	const [uploads, setUploads] = useState([])
	const uploadsRef = useRef(uploads)

	useEffect(() => {
		uploadsRef.current = uploads
	}, [uploads])

	const revokeUrls = useCallback((list) => {
		list.forEach((item) => {
			if (isBlobUrl(item.previewUrl)) URL.revokeObjectURL(item.previewUrl)
			if (isBlobUrl(item.resultUrl)) URL.revokeObjectURL(item.resultUrl)
			if (isBlobUrl(item.resultOriginalUrl)) URL.revokeObjectURL(item.resultOriginalUrl)
		})
	}, [])

	const addUploads = useCallback((files) => {
		if (!files?.length) return []
		let created = []
		setUploads((prev) => {
			created = files.map((file) => createUploadEntry(file))
			return [...prev, ...created]
		})
		return created
	}, [])

	const updateUpload = useCallback((id, updater) => {
		setUploads((prev) =>
			prev.map((item) => {
				if (item.id !== id) return item
				const next = typeof updater === 'function' ? updater(item) : { ...item, ...updater }

				const preservingOriginalResult =
					item.resultUrl &&
					item.resultOriginalUrl &&
					item.resultUrl === item.resultOriginalUrl &&
					next.resultOriginalUrl === item.resultOriginalUrl

				if (item.resultUrl && item.resultUrl !== next.resultUrl && next.resultUrl && !preservingOriginalResult && isBlobUrl(item.resultUrl)) {
					URL.revokeObjectURL(item.resultUrl)
				}

				if (!next.resultUrl && item.resultUrl && item.resultUrl !== next.resultUrl && !preservingOriginalResult && isBlobUrl(item.resultUrl)) {
					URL.revokeObjectURL(item.resultUrl)
				}

				if (item.resultOriginalUrl && item.resultOriginalUrl !== next.resultOriginalUrl && next.resultOriginalUrl && isBlobUrl(item.resultOriginalUrl)) {
					URL.revokeObjectURL(item.resultOriginalUrl)
				}

				if (!next.resultOriginalUrl && item.resultOriginalUrl && item.resultOriginalUrl !== next.resultOriginalUrl && isBlobUrl(item.resultOriginalUrl)) {
					URL.revokeObjectURL(item.resultOriginalUrl)
				}

				return next
			})
		)
	}, [])

	const removeUpload = useCallback((id) => {
		setUploads((prev) => {
			const target = prev.find((item) => item.id === id)
			if (target) {
				if (isBlobUrl(target.previewUrl)) URL.revokeObjectURL(target.previewUrl)
				if (isBlobUrl(target.resultUrl)) URL.revokeObjectURL(target.resultUrl)
				if (isBlobUrl(target.resultOriginalUrl)) URL.revokeObjectURL(target.resultOriginalUrl)
			}
			return prev.filter((item) => item.id !== id)
		})
	}, [])

	const clearUploads = useCallback(() => {
		revokeUrls(uploadsRef.current)
		setUploads([])
	}, [revokeUrls])

	const value = useMemo(
		() => ({
			uploads,
			addUploads,
			updateUpload,
			removeUpload,
			clearUploads,
			defaultSettings
		}),
		[uploads, addUploads, updateUpload, removeUpload, clearUploads]
	)

	return <UploadContext.Provider value={value}>{children}</UploadContext.Provider>
}

export function useUploadContext() {
	const context = useContext(UploadContext)
	if (!context) {
		throw new Error('useUploadContext must be used within an UploadProvider')
	}
	return context
}
