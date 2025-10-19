"use client"

import { useEffect, useRef, useState } from 'react'

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)

const formatValue = (value, stat, isComplete) => {
	const current = Math.min(value, stat.value)
	const decimals = typeof stat.decimals === 'number' ? stat.decimals : null
	const numericDisplay = decimals !== null ? current.toFixed(decimals) : Math.round(current).toLocaleString('en-US')
	const prefix = stat.prefix && isComplete ? stat.prefix : ''
	const suffix = stat.suffix ?? ''
	return `${prefix}${numericDisplay}${suffix}`
}

export default function HeroStats({ stats, className }) {
	const containerRef = useRef(null)
	const [animatedValues, setAnimatedValues] = useState(stats.map(() => 0))
	const [isComplete, setIsComplete] = useState(false)
	const hasAnimated = useRef(false)

	useEffect(() => {
		setAnimatedValues(stats.map(() => 0))
		hasAnimated.current = false
		setIsComplete(false)
	}, [stats])

	useEffect(() => {
		const node = containerRef.current
		if (!node || hasAnimated.current) return

		let frameId

		const startAnimation = () => {
			const duration = 1500
			const start = performance.now()

			const tick = (now) => {
				const progress = Math.min((now - start) / duration, 1)
				const eased = easeOutCubic(progress)

				setAnimatedValues(
					stats.map((stat) => {
						const target = stat.value
						const nextValue = target * eased
						if (typeof stat.decimals === 'number') {
							return Number(nextValue.toFixed(stat.decimals))
						}
						return Math.round(nextValue)
					})
				)

				if (progress < 1) {
					frameId = requestAnimationFrame(tick)
				} else {
					setAnimatedValues(stats.map((stat) => stat.value))
					setIsComplete(true)
				}
			}

			frameId = requestAnimationFrame(tick)
		}

		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting && !hasAnimated.current) {
						hasAnimated.current = true
						setIsComplete(false)
						startAnimation()
					}
				})
			},
			{ threshold: 0.35 }
		)

		observer.observe(node)

		return () => {
			observer.disconnect()
			if (frameId) {
				cancelAnimationFrame(frameId)
			}
		}
	}, [stats])

	const combinedClassName = ['flex flex-col gap-5 rounded-3xl border border-white/10 bg-white/10 p-6', className]
		.filter(Boolean)
		.join(' ')

	return (
		<dl ref={containerRef} className={combinedClassName}>
			{stats.map((stat, index) => (
				<div key={stat.label} className="space-y-1">
					<dt className="text-[11px] font-semibold uppercase tracking-[0.3em] text-slate-400">{stat.label}</dt>
					<dd className="text-2xl font-semibold text-white">{formatValue(animatedValues[index] ?? 0, stat, isComplete)}</dd>
				</div>
			))}
		</dl>
	)
}
