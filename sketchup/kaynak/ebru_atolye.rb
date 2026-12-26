# encoding: UTF-8
# Ebru Atölye - SketchUp eklentisi (yükleyici)
# SketchUp 2017 ve sonrası için. Kurulum: Window > Extension Manager > Install Extension > ebru_atolye.rbz

require 'sketchup.rb'
require 'extensions.rb'

module EbruAtolye
  VERSION = '1.5.0'.freeze unless defined?(VERSION)
  PLUGIN_DIR = File.join(File.dirname(__FILE__).dup.force_encoding('UTF-8'), 'ebru_atolye') unless defined?(PLUGIN_DIR)

  unless file_loaded?(__FILE__)
    ext = SketchupExtension.new('Ebru Atölye', File.join(PLUGIN_DIR, 'main'))
    ext.description = 'Jüri dönemi araçları: model temizliği, çizgiden duvar örme, ' \
                      'pencere/kapı boşluğu, jüri sahneleri, lazer kesim için dışa aktarma ve tariften model üretme.'
    ext.version = VERSION
    ext.creator = 'Ebru Mimarlık Atölyesi'
    ext.copyright = '2026'
    Sketchup.register_extension(ext, true)
    file_loaded(__FILE__)
  end
end
