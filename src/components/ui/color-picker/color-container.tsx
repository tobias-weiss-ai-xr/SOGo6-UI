import { cn } from '@/lib/utils'
import { PaintBucket } from 'lucide-react'
import { useTranslations } from 'next-intl'
import React, { useEffect, useRef, useState } from 'react'
import { Button } from '../button'
import ColorBox from './color-box'
import ColorPanel from './color-panel'

interface ColorContainerProps {
  initialColor?: string
  onColorChange: (_color: string) => void
  className?: string
  containerId: string
}

const ColorContainer: React.FC<ColorContainerProps> = ({
  onColorChange,
  className,
  initialColor,
  containerId,
}) => {
  const [open, setOpen] = useState(false)
  const t = useTranslations('COMPONENTS.color-picker')
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [containerRef])

  return (
    <div
      id={containerId}
      ref={containerRef}
      className={cn('relative', className)}
    >
      <Button
        type="button"
        onClick={() => setOpen(!open)}
        variant={'ghost'}
        size={'icon'}
        aria-label={t('choose-color')}
        style={{ color: initialColor }}
        className={cn(
          'relative -z-0 rounded-full text-sm font-medium transition-colors duration-75',
          open ? 'text-slate-300' : 'text-slate-500'
        )}
      >
        <PaintBucket />
      </Button>
      {open && (
        <ColorBox>
          <ColorPanel setColor={onColorChange} />
        </ColorBox>
      )}
    </div>
  )
}

export default ColorContainer
