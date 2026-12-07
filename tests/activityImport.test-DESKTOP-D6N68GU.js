import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeTracks, estimateDistanceMeters } from '../src/utils/activityImport.js'

test('summarizeTracks returns correct shape for GPX-like tracks', () => {
    const tracks = [{
        name: 'Sabah Koşusu',
        type: 'running',
        points: [{ lat: 41.0082, lng: 28.9784 }, { lat: 41.0090, lng: 28.9795 }],
        timestamp: new Date('2026-11-28T08:00:00Z'),
    }]
    const s = summarizeTracks(tracks)
    assert.equal(s.length, 1)
    assert.equal(s[0].pointCount, 2)
    assert.equal(s[0].name, 'Sabah Koşusu')
    assert.equal(s[0].type, 'running')
    assert.equal(s[0].bounds.minLat, 41.0082)
    assert.equal(s[0].bounds.maxLat, 41.0090)
    assert.equal(s[0].bounds.minLng, 28.9784)
    assert.equal(s[0].bounds.maxLng, 28.9795)
})

test('summarizeTracks handles empty tracks array', () => {
    const s = summarizeTracks([])
    assert.equal(s.length, 0)
})

test('summarizeTracks handles track without timestamp', () => {
    const tracks = [{
        name: 'Yürüş',
        type: 'hiking',
        points: [{ lat: 40, lng: 29 }],
        timestamp: null,
    }]
    const s = summarizeTracks(tracks)
    assert.equal(s[0].start, null)
    assert.equal(s[0].pointCount, 1)
})

test('estimateDistanceMeters returns 0 for empty points', () => {
    assert.equal(estimateDistanceMeters([]), 0)
    assert.equal(estimateDistanceMeters([{ lat: 41, lng: 29 }]), 0)
})

test('estimateDistanceMeters calculates positive distance for two points', () => {
    const d = estimateDistanceMeters([
        { lat: 41.0082, lng: 28.9784 },
        { lat: 41.0090, lng: 28.9795 },
    ])
    assert.ok(d > 0, 'mesafe pozitif olmalı')
})

test('estimateDistanceMeters returns 0 for identical points', () => {
    const d = estimateDistanceMeters([
        { lat: 41.0082, lng: 28.9784 },
        { lat: 41.0082, lng: 28.9784 },
    ])
    assert.equal(d, 0)
})
