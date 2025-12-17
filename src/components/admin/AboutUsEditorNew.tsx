import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { 
  Loader2, Save, ChevronUp, ChevronDown, Trash2, Plus, Image as ImageIcon,
  Smile, Type, Box, AlertCircle, Info, CheckCircle, AlertTriangle,
  Code, Quote, Minus
} from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Switch } from '@/components/ui/switch';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { useWallet } from '@/hooks/useWallet';

const quillModules = {
  toolbar: [
    [{ header: [1, 2, 3, 4, 5, false] }],
    ['bold', 'italic', 'underline', 'strike', 'blockquote', 'code-block'],
    [{ color: [] }, { background: [] }],
    [{ align: [] }],
    [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
    ['link', 'image', 'video'],
    ['clean']
  ]
};

const quillFormats = [
  'header', 'bold', 'italic', 'underline', 'strike', 'blockquote', 'code-block',
  'color', 'background', 'align', 'list', 'bullet', 'indent', 'link', 'image', 'video'
];

// Emoji categories
const emojiCategories = {
  'Smileys': ['😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘'],
  'Gestures': ['👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '✋', '👋', '🙏'],
  'Objects': ['💻', '📱', '⌨️', '🖱️', '🖨️', '💾', '🎮', '🎯', '🎨', '🎭', '🎬', '🎤', '🎧', '🎼', '🎸'],
  'Symbols': ['❤️', '💙', '💚', '💛', '🧡', '💜', '🖤', '🤍', '💔', '❣️', '💕', '💞', '💓', '⭐', '✨'],
  'Nature': ['🌟', '🌞', '🌝', '🌙', '🌎', '🌍', '🌏', '🪐', '💫', '🔥', '💧', '🌊', '🌈', '☀️', '🌤️']
};

interface ContentBlock {
  id: string;
  type: 'text' | 'image' | 'container' | 'emoji' | 'divider' | 'code' | 'quote';
  content: any;
  order: number;
}

interface AboutSection {
  id: string;
  section_id: string;
  section_label: string;
  content: any;
  section_order: number;
  is_active: boolean;
}

export function AboutUsEditorNew() {
  const { address } = useWallet();
  const [sections, setSections] = useState<AboutSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('');
  const [addOpen, setAddOpen] = useState(false);
  const [autoSave, setAutoSave] = useState(true);

  // Block editor state
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [containerDialogOpen, setContainerDialogOpen] = useState(false);
  const [currentSectionId, setCurrentSectionId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [containerType, setContainerType] = useState<'info' | 'warning' | 'success' | 'error'>('info');
  const [containerContent, setContainerContent] = useState('');
  const [newSectionLabel, setNewSectionLabel] = useState('');
  
  // Refs for scroll position preservation
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const quillRefs = useRef<{ [key: string]: any }>({});
  const scrollPositionRef = useRef<number>(0);

  const FUNCTION_NAME = 'update-about-content';

  useEffect(() => {
    fetchSections();
  }, []);

  const fetchSections = async () => {
    try {
      const { data, error } = await supabase
        .from('about_us_content')
        .select('*')
        .order('section_order');

      if (error) throw error;

      setSections(data || []);
      if (data && data.length > 0 && !activeTab) {
        setActiveTab(data[0].section_id);
      }
    } catch (error) {
      console.error('Error fetching sections:', error);
      toast.error('Failed to load sections');
    } finally {
      setLoading(false);
    }
  };

  const updateSection = async (sectionId: string, updates: any) => {
    setSaving(true);
    try {
      const { error } = await supabase.functions.invoke(FUNCTION_NAME, {
        body: { 
          action: 'update',
          section_id: sectionId,
          updates
        },
        headers: {
          'x-admin-wallet': (address || '').toLowerCase()
        }
      });

      if (error) throw error;
      toast.success('Section updated successfully');
      await fetchSections();
    } catch (error) {
      console.error('Error updating section:', error);
      toast.error('Failed to update section');
    } finally {
      setSaving(false);
    }
  };

  // Initialize blocks from content or create default
  const getBlocks = (section: AboutSection): ContentBlock[] => {
    if (section.content?.blocks && Array.isArray(section.content.blocks)) {
      return section.content.blocks;
    }
    // Convert old format to blocks
    if (section.section_id === 'banner') {
      return [{
        id: '1',
        type: 'image',
        content: {
          url: section.content?.image_url || '',
          alt: section.content?.alt_text || '',
          caption: ''
        },
        order: 1
      }];
    }
    return [{
      id: '1',
      type: 'text',
      content: {
        title: section.content?.title || '',
        text: section.content?.content || '',
        title_size: section.content?.title_size || 'text-4xl',
        text_size: section.content?.content_size || 'text-base',
        text_align: section.content?.text_align || 'left'
      },
      order: 1
    }];
  };

  const updateBlocks = (sectionId: string, blocks: ContentBlock[]) => {
    const section = sections.find(s => s.section_id === sectionId);
    if (!section) return;

    // Preserve scroll position before state update
    scrollPositionRef.current = window.scrollY;

    const updatedContent = {
      ...section.content,
      blocks: blocks.sort((a, b) => a.order - b.order)
    };

    setSections(sections.map(s => 
      s.section_id === sectionId ? { ...s, content: updatedContent } : s
    ));

    // Restore scroll position after React updates DOM
    requestAnimationFrame(() => {
      window.scrollTo(0, scrollPositionRef.current);
    });

    if (autoSave) {
      updateSection(sectionId, { content: updatedContent });
    }
  };

  const addBlock = (sectionId: string, type: ContentBlock['type']) => {
    const section = sections.find(s => s.section_id === sectionId);
    if (!section) return;

    const blocks = getBlocks(section);
    const maxOrder = Math.max(...blocks.map(b => b.order), 0);
    
    const newBlock: ContentBlock = {
      id: Date.now().toString(),
      type,
      content: type === 'text' ? { title: '', text: '', title_size: 'text-2xl', text_size: 'text-base', text_align: 'left' } :
               type === 'image' ? { url: '', alt: '', caption: '' } :
               type === 'container' ? { type: 'info', content: '' } :
               type === 'code' ? { language: 'javascript', code: '' } :
               type === 'quote' ? { text: '', author: '' } :
               type === 'divider' ? {} :
               type === 'emoji' ? { emoji: '😀' } : {},
      order: maxOrder + 1
    };

    updateBlocks(sectionId, [...blocks, newBlock]);
  };

  const updateBlock = (sectionId: string, blockId: string, content: any) => {
    const section = sections.find(s => s.section_id === sectionId);
    if (!section) return;

    const blocks = getBlocks(section);
    updateBlocks(sectionId, blocks.map(b => b.id === blockId ? { ...b, content } : b));
  };

  const deleteBlock = (sectionId: string, blockId: string) => {
    const section = sections.find(s => s.section_id === sectionId);
    if (!section) return;

    const blocks = getBlocks(section);
    updateBlocks(sectionId, blocks.filter(b => b.id !== blockId));
  };

  const moveBlock = (sectionId: string, blockId: string, direction: 'up' | 'down') => {
    const section = sections.find(s => s.section_id === sectionId);
    if (!section) return;

    const blocks = getBlocks(section);
    const index = blocks.findIndex(b => b.id === blockId);
    if (index === -1) return;
    
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= blocks.length) return;

    const reordered = [...blocks];
    [reordered[index], reordered[newIndex]] = [reordered[newIndex], reordered[index]];
    reordered.forEach((block, idx) => block.order = idx + 1);

    updateBlocks(sectionId, reordered);
  };

  const moveSection = async (sectionId: string, direction: 'up' | 'down') => {
    const index = sections.findIndex(s => s.section_id === sectionId);
    if (index === -1) return;
    
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= sections.length) return;

    const reordered = [...sections];
    [reordered[index], reordered[newIndex]] = [reordered[newIndex], reordered[index]];
    
    // Update section_order for all affected sections
    const updates = reordered.map((section, idx) => ({
      section_id: section.section_id,
      section_order: idx + 1
    }));

    try {
      setSaving(true);
      
      // Use supabase.functions.invoke instead of raw fetch
      const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, {
        body: { 
          action: 'reorder', 
          updates 
        },
        headers: {
          'x-admin-wallet': address || ''
        }
      });

      if (error) throw error;

      await fetchSections();
      toast.success('Sections reordered successfully');
    } catch (error) {
      console.error('Error reordering sections:', error);
      toast.error('Failed to reorder sections');
    } finally {
      setSaving(false);
    }
  };

  const createNewSection = async () => {
    if (!newSectionLabel.trim()) {
      toast.error('Please enter a section label');
      return;
    }

    const sectionId = newSectionLabel.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    
    // Check if section ID already exists
    if (sections.some(s => s.section_id === sectionId)) {
      toast.error('A section with this name already exists');
      return;
    }

    const maxOrder = Math.max(...sections.map(s => s.section_order), 0);
    
    const newSection = {
      section_id: sectionId,
      section_label: newSectionLabel.trim(),
      content: {
        blocks: [
          {
            id: '1',
            type: 'text',
            order: 1,
            content: {
              title: newSectionLabel.trim(),
              text: '',
              title_size: 'text-4xl',
              text_size: 'text-base',
              text_align: 'left'
            }
          }
        ]
      },
      section_order: maxOrder + 1,
      is_active: true
    };

    try {
      setSaving(true);
      
      const { error } = await supabase.functions.invoke(FUNCTION_NAME, {
        body: { 
          action: 'insert',
          row: newSection
        },
        headers: {
          'x-admin-wallet': (address || '').toLowerCase()
        }
      });

      if (error) throw error;

      await fetchSections();
      setNewSectionLabel('');
      setAddOpen(false);
      setActiveTab(sectionId);
      toast.success('Section created successfully');
    } catch (error: any) {
      console.error('Error creating section:', error);
      toast.error(error.message || 'Failed to create section');
    } finally {
      setSaving(false);
    }
  };

  const deleteSection = async (sectionId: string) => {
    try {
      setSaving(true);
      
      const { error } = await supabase.functions.invoke(FUNCTION_NAME, {
        body: { 
          action: 'delete',
          section_id: sectionId
        },
        headers: {
          'x-admin-wallet': (address || '').toLowerCase()
        }
      });

      if (error) throw error;

      // Switch to another tab before deleting
      const currentIndex = sections.findIndex(s => s.section_id === sectionId);
      if (activeTab === sectionId) {
        const newActiveIndex = currentIndex > 0 ? currentIndex - 1 : (sections.length > 1 ? 1 : 0);
        if (sections[newActiveIndex]) {
          setActiveTab(sections[newActiveIndex].section_id);
        }
      }

      await fetchSections();
      toast.success('Section deleted successfully');
    } catch (error: any) {
      console.error('Error deleting section:', error);
      toast.error(error.message || 'Failed to delete section');
    } finally {
      setSaving(false);
    }
  };

  const insertImage = () => {
    if (!imageUrl || !currentSectionId) return;
    
    const section = sections.find(s => s.section_id === currentSectionId);
    if (!section) return;

    const blocks = getBlocks(section);
    const maxOrder = Math.max(...blocks.map(b => b.order), 0);
    
    const newBlock: ContentBlock = {
      id: Date.now().toString(),
      type: 'image',
      content: { url: imageUrl, alt: imageAlt, caption: imageCaption },
      order: maxOrder + 1
    };

    updateBlocks(currentSectionId, [...blocks, newBlock]);
    setImageUrl('');
    setImageAlt('');
    setImageCaption('');
    setImageDialogOpen(false);
  };

  const insertContainer = () => {
    if (!containerContent || !currentSectionId) return;
    
    const section = sections.find(s => s.section_id === currentSectionId);
    if (!section) return;

    const blocks = getBlocks(section);
    const maxOrder = Math.max(...blocks.map(b => b.order), 0);
    
    const newBlock: ContentBlock = {
      id: Date.now().toString(),
      type: 'container',
      content: { type: containerType, content: containerContent },
      order: maxOrder + 1
    };

    updateBlocks(currentSectionId, [...blocks, newBlock]);
    setContainerContent('');
    setContainerDialogOpen(false);
  };

  const getContainerStyles = (type: string) => {
    switch (type) {
      case 'info':
        return { bg: 'bg-blue-50 dark:bg-blue-950', border: 'border-blue-200 dark:border-blue-800', icon: <Info className="w-5 h-5 text-blue-600" /> };
      case 'warning':
        return { bg: 'bg-yellow-50 dark:bg-yellow-950', border: 'border-yellow-200 dark:border-yellow-800', icon: <AlertTriangle className="w-5 h-5 text-yellow-600" /> };
      case 'success':
        return { bg: 'bg-green-50 dark:bg-green-950', border: 'border-green-200 dark:border-green-800', icon: <CheckCircle className="w-5 h-5 text-green-600" /> };
      case 'error':
        return { bg: 'bg-red-50 dark:bg-red-950', border: 'border-red-200 dark:border-red-800', icon: <AlertCircle className="w-5 h-5 text-red-600" /> };
      default:
        return { bg: 'bg-gray-50 dark:bg-gray-950', border: 'border-gray-200 dark:border-gray-800', icon: <Info className="w-5 h-5 text-gray-600" /> };
    }
  };

  const renderBlock = (sectionId: string, block: ContentBlock, index: number, totalBlocks: number) => {
    const commonActions = (
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => moveBlock(sectionId, block.id, 'up')}
          disabled={index === 0}
        >
          <ChevronUp className="w-4 h-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => moveBlock(sectionId, block.id, 'down')}
          disabled={index === totalBlocks - 1}
        >
          <ChevronDown className="w-4 h-4" />
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="sm" variant="ghost">
              <Trash2 className="w-4 h-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Block</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this block? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => deleteBlock(sectionId, block.id)}>
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );

    switch (block.type) {
      case 'text':
        return (
          <div key={block.id} className="border rounded-lg p-4 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-semibold flex items-center gap-2">
                <Type className="w-4 h-4" />
                Text Block
              </h4>
              {commonActions}
            </div>
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={block.content.title || ''}
                onChange={(e) => updateBlock(sectionId, block.id, { ...block.content, title: e.target.value })}
                placeholder="Enter title"
              />
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={block.content.title_size || 'text-2xl'}
                  onValueChange={(value) => updateBlock(sectionId, block.id, { ...block.content, title_size: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Title size" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text-xl">Small</SelectItem>
                    <SelectItem value="text-2xl">Medium</SelectItem>
                    <SelectItem value="text-3xl">Large</SelectItem>
                    <SelectItem value="text-4xl">Extra Large</SelectItem>
                    <SelectItem value="text-5xl">Huge</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={block.content.text_align || 'left'}
                  onValueChange={(value) => updateBlock(sectionId, block.id, { ...block.content, text_align: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Alignment" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="left">Left</SelectItem>
                    <SelectItem value="center">Center</SelectItem>
                    <SelectItem value="right">Right</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Content</Label>
              <ReactQuill
                theme="snow"
                value={block.content.text || ''}
                onChange={(value) => updateBlock(sectionId, block.id, { ...block.content, text: value })}
                modules={quillModules}
                formats={quillFormats}
                className="bg-white dark:bg-gray-900 [&_.ql-editor]:text-gray-900 dark:[&_.ql-editor]:text-gray-100 [&_.ql-editor]:min-h-[200px] [&_.ql-toolbar]:sticky [&_.ql-toolbar]:top-0 [&_.ql-toolbar]:z-50 [&_.ql-toolbar]:bg-white dark:[&_.ql-toolbar]:bg-gray-800"
              />
            </div>
          </div>
        );

      case 'image':
        return (
          <div key={block.id} className="border rounded-lg p-4 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-semibold flex items-center gap-2">
                <ImageIcon className="w-4 h-4" />
                Image Block
              </h4>
              {commonActions}
            </div>
            <div className="space-y-2">
              <Label>Image URL</Label>
              <Input
                value={block.content.url || ''}
                onChange={(e) => updateBlock(sectionId, block.id, { ...block.content, url: e.target.value })}
                placeholder="https://example.com/image.jpg"
              />
              {block.content.url && (
                <img src={block.content.url} alt={block.content.alt} className="w-full rounded-lg max-h-96 object-cover" />
              )}
              <Label>Alt Text</Label>
              <Input
                value={block.content.alt || ''}
                onChange={(e) => updateBlock(sectionId, block.id, { ...block.content, alt: e.target.value })}
                placeholder="Image description"
              />
              <Label>Caption (optional)</Label>
              <Input
                value={block.content.caption || ''}
                onChange={(e) => updateBlock(sectionId, block.id, { ...block.content, caption: e.target.value })}
                placeholder="Image caption"
              />
            </div>
          </div>
        );

      case 'container':
        const styles = getContainerStyles(block.content.type);
        return (
          <div key={block.id} className="border rounded-lg p-4 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-semibold flex items-center gap-2">
                <Box className="w-4 h-4" />
                Container Block
              </h4>
              {commonActions}
            </div>
            <div className="space-y-2">
              <Label>Container Type</Label>
              <Select
                value={block.content.type || 'info'}
                onValueChange={(value) => updateBlock(sectionId, block.id, { ...block.content, type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="info">Info</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="success">Success</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                </SelectContent>
              </Select>
              <Label>Content</Label>
              <Textarea
                value={block.content.content || ''}
                onChange={(e) => updateBlock(sectionId, block.id, { ...block.content, content: e.target.value })}
                placeholder="Container content"
                rows={4}
              />
              <div className={`${styles.bg} ${styles.border} border-2 rounded-lg p-4 flex gap-3`}>
                {styles.icon}
                <p className="text-sm">{block.content.content || 'Preview...'}</p>
              </div>
            </div>
          </div>
        );

      case 'code':
        return (
          <div key={block.id} className="border rounded-lg p-4 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-semibold flex items-center gap-2">
                <Code className="w-4 h-4" />
                Code Block
              </h4>
              {commonActions}
            </div>
            <div className="space-y-2">
              <Label>Language</Label>
              <Select
                value={block.content.language || 'javascript'}
                onValueChange={(value) => updateBlock(sectionId, block.id, { ...block.content, language: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="javascript">JavaScript</SelectItem>
                  <SelectItem value="typescript">TypeScript</SelectItem>
                  <SelectItem value="python">Python</SelectItem>
                  <SelectItem value="solidity">Solidity</SelectItem>
                  <SelectItem value="bash">Bash</SelectItem>
                  <SelectItem value="json">JSON</SelectItem>
                </SelectContent>
              </Select>
              <Label>Code</Label>
              <Textarea
                value={block.content.code || ''}
                onChange={(e) => updateBlock(sectionId, block.id, { ...block.content, code: e.target.value })}
                placeholder="// Enter code here"
                rows={8}
                className="font-mono text-sm"
              />
            </div>
          </div>
        );

      case 'quote':
        return (
          <div key={block.id} className="border rounded-lg p-4 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-semibold flex items-center gap-2">
                <Quote className="w-4 h-4" />
                Quote Block
              </h4>
              {commonActions}
            </div>
            <div className="space-y-2">
              <Label>Quote Text</Label>
              <Textarea
                value={block.content.text || ''}
                onChange={(e) => updateBlock(sectionId, block.id, { ...block.content, text: e.target.value })}
                placeholder="Enter quote"
                rows={3}
              />
              <Label>Author (optional)</Label>
              <Input
                value={block.content.author || ''}
                onChange={(e) => updateBlock(sectionId, block.id, { ...block.content, author: e.target.value })}
                placeholder="Author name"
              />
              <div className="border-l-4 border-gray-300 pl-4 py-2 italic">
                <p>{block.content.text || 'Quote preview...'}</p>
                {block.content.author && <p className="text-sm text-gray-600 mt-2">— {block.content.author}</p>}
              </div>
            </div>
          </div>
        );

      case 'divider':
        return (
          <div key={block.id} className="border rounded-lg p-4 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-semibold flex items-center gap-2">
                <Minus className="w-4 h-4" />
                Divider
              </h4>
              {commonActions}
            </div>
            <hr className="border-t-2 border-gray-300" />
          </div>
        );

      case 'emoji':
        return (
          <div key={block.id} className="border rounded-lg p-4 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-semibold flex items-center gap-2">
                <Smile className="w-4 h-4" />
                Emoji Block
              </h4>
              {commonActions}
            </div>
            <div className="text-6xl text-center">
              {block.content.emoji || '😀'}
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setCurrentSectionId(sectionId);
                setEmojiPickerOpen(true);
              }}
            >
              Change Emoji
            </Button>
          </div>
        );

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Enhanced About Us Page Editor</CardTitle>
              <p className="text-sm text-muted-foreground mt-2">
                World-class document editor with rich content blocks, emojis, images, and more
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Switch
                  checked={autoSave}
                  onCheckedChange={setAutoSave}
                />
                <Label>Auto-save</Label>
              </div>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex justify-end">
            <Dialog open={addOpen} onOpenChange={setAddOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Plus className="w-4 h-4 mr-2" />
                  Add New Section
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Section</DialogTitle>
                  <DialogDescription>
                    Add a new section to your About Us page
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="section-label">Section Label</Label>
                    <Input
                      id="section-label"
                      value={newSectionLabel}
                      onChange={(e) => setNewSectionLabel(e.target.value)}
                      placeholder="e.g., List Your Collection"
                    />
                    <p className="text-sm text-muted-foreground">
                      This will be displayed in the navigation menu
                    </p>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setAddOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={createNewSection} disabled={saving || !newSectionLabel.trim()}>
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      'Create Section'
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="mb-4">
              {sections.map((section) => (
                <TabsTrigger key={section.section_id} value={section.section_id}>
                  {section.section_label}
                </TabsTrigger>
              ))}
            </TabsList>

            {sections.map((section) => (
              <TabsContent key={section.section_id} value={section.section_id} className="space-y-4">
                <div className="sticky top-0 z-10 bg-background border-b pb-4 mb-4 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-semibold">{section.section_label}</h3>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSection(section.section_id, 'up')}
                        disabled={sections.findIndex(s => s.section_id === section.section_id) === 0}
                        title="Move section up"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSection(section.section_id, 'down')}
                        disabled={sections.findIndex(s => s.section_id === section.section_id) === sections.length - 1}
                        title="Move section down"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            title="Delete section"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Section?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete the "{section.section_label}" section? This will remove all content blocks in this section. This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => deleteSection(section.section_id)} className="bg-destructive hover:bg-destructive/90">
                              Delete Section
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Dialog open={imageDialogOpen} onOpenChange={setImageDialogOpen}>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setCurrentSectionId(section.section_id)}
                        >
                          <ImageIcon className="w-4 h-4 mr-2" />
                          Add Image
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Insert Image</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label>Image URL</Label>
                            <Input
                              value={imageUrl}
                              onChange={(e) => setImageUrl(e.target.value)}
                              placeholder="https://example.com/image.jpg"
                            />
                          </div>
                          <div>
                            <Label>Alt Text</Label>
                            <Input
                              value={imageAlt}
                              onChange={(e) => setImageAlt(e.target.value)}
                              placeholder="Description of the image"
                            />
                          </div>
                          <div>
                            <Label>Caption (optional)</Label>
                            <Input
                              value={imageCaption}
                              onChange={(e) => setImageCaption(e.target.value)}
                              placeholder="Image caption"
                            />
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setImageDialogOpen(false)}>
                            Cancel
                          </Button>
                          <Button onClick={insertImage}>Insert</Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>

                    <Dialog open={containerDialogOpen} onOpenChange={setContainerDialogOpen}>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setCurrentSectionId(section.section_id)}
                        >
                          <Box className="w-4 h-4 mr-2" />
                          Add Container
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Insert Container</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label>Container Type</Label>
                            <Select value={containerType} onValueChange={(v: any) => setContainerType(v)}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="info">Info</SelectItem>
                                <SelectItem value="warning">Warning</SelectItem>
                                <SelectItem value="success">Success</SelectItem>
                                <SelectItem value="error">Error</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label>Content</Label>
                            <Textarea
                              value={containerContent}
                              onChange={(e) => setContainerContent(e.target.value)}
                              placeholder="Enter container content"
                              rows={4}
                            />
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setContainerDialogOpen(false)}>
                            Cancel
                          </Button>
                          <Button onClick={insertContainer}>Insert</Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>

                    <Dialog open={emojiPickerOpen} onOpenChange={setEmojiPickerOpen}>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setCurrentSectionId(section.section_id)}
                        >
                          <Smile className="w-4 h-4 mr-2" />
                          Emoji
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl">
                        <DialogHeader>
                          <DialogTitle>Select Emoji</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 max-h-96 overflow-y-auto">
                          {Object.entries(emojiCategories).map(([category, emojis]) => (
                            <div key={category}>
                              <h4 className="font-semibold mb-2">{category}</h4>
                              <div className="grid grid-cols-10 gap-2">
                                {emojis.map((emoji) => (
                                  <Button
                                    key={emoji}
                                    variant="ghost"
                                    className="text-2xl h-12 w-12 p-0"
                                    onClick={() => {
                                      addBlock(section.section_id, 'emoji');
                                      const blocks = getBlocks(section);
                                      const lastBlock = blocks[blocks.length - 1];
                                      if (lastBlock) {
                                        updateBlock(section.section_id, lastBlock.id, { emoji });
                                      }
                                      setEmojiPickerOpen(false);
                                    }}
                                  >
                                    {emoji}
                                  </Button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </DialogContent>
                    </Dialog>

                    <Select onValueChange={(type: any) => addBlock(section.section_id, type)}>
                      <SelectTrigger className="w-[180px]">
                        <Plus className="w-4 h-4 mr-2" />
                        <SelectValue placeholder="Add Block" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="text">Text Block</SelectItem>
                        <SelectItem value="quote">Quote</SelectItem>
                        <SelectItem value="code">Code Block</SelectItem>
                        <SelectItem value="divider">Divider</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-4">
                  {getBlocks(section).map((block, index, arr) => 
                    renderBlock(section.section_id, block, index, arr.length)
                  )}
                </div>

                {getBlocks(section).length === 0 && (
                  <div className="text-center py-12 border-2 border-dashed rounded-lg">
                    <p className="text-muted-foreground">No content blocks yet. Add your first block above!</p>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    onClick={() => {
                      const section = sections.find(s => s.section_id === activeTab);
                      if (section) {
                        updateSection(section.section_id, { content: section.content });
                      }
                    }}
                    disabled={saving}
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        Save Changes
                      </>
                    )}
                  </Button>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
