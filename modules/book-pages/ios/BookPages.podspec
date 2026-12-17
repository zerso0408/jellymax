Pod::Spec.new do |s|
  s.name           = 'BookPages'
  s.version        = '1.0.0'
  s.summary        = 'Renders PDF pages to images for the book reader'
  s.description    = 'Page count and page rendering of PDF files with PDFKit, so PDFs and comics share one page viewer.'
  s.author         = ''
  s.homepage       = 'https://github.com/streamyfin/streamyfin'
  s.platforms      = { :ios => '15.1', :tvos => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # PDFKit is iOS only; on tvOS the module answers that it cannot render.
  s.ios.frameworks = 'PDFKit', 'UIKit'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,mm,swift}"
end
