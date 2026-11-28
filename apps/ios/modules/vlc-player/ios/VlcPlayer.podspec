Pod::Spec.new do |s|
  s.name           = 'VlcPlayer'
  s.version        = '1.0.0'
  s.summary        = 'Universal IPTV media playback via MobileVLCKit (MPEG-TS, HLS, MKV, AVI, MP2, AC-3, DTS, HEVC).'
  s.author         = 'Odin Stream'
  s.homepage       = 'https://github.com/mtahca/MrStreamer'
  s.license        = 'GPL-3.0-only'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'MobileVLCKit', '3.7.5'

  s.source_files = '**/*.swift'
end
