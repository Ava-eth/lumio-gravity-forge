import { SearchResult } from '@/hooks/useSearch';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Heart, User, Image as ImageIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface SearchResultsProps {
  results: SearchResult[];
  onResultClick: () => void;
}

export function SearchResults({ results, onResultClick }: SearchResultsProps) {
  const navigate = useNavigate();

  const handleResultClick = (result: SearchResult) => {
    onResultClick();
    
    switch (result.type) {
      case 'nft':
        // Navigate to NFT profile page if we have the data
        if (result.collection_address && result.token_id !== undefined) {
          navigate(`/nft/${result.collection_address}/${result.token_id}`);
        }
        break;
      case 'user':
        navigate(`/profile/${result.wallet_address}`);
        break;
      case 'collection':
        // Navigate to collection page if we have collection address
        if (result.collection_address) {
          navigate(`/collections?collection=${result.collection_address}`);
        }
        break;
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'nft':
        return <ImageIcon className="w-4 h-4" />;
      case 'user':
        return <User className="w-4 h-4" />;
      case 'collection':
        return <ImageIcon className="w-4 h-4" />;
      default:
        return null;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'nft':
        return 'bg-blue-500/10 text-blue-500';
      case 'user':
        return 'bg-green-500/10 text-green-500';
      case 'creator':
        return 'bg-purple-500/10 text-purple-500';
      case 'collection':
        return 'bg-purple-500/10 text-purple-500';
      default:
        return 'bg-gray-500/10 text-gray-500';
    }
  };

  if (results.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        No results found
      </div>
    );
  }

  return (
    <div className="max-h-96 overflow-y-auto">
      {results.map((result) => (
        <div
          key={`${result.type}-${result.id}`}
          onClick={() => handleResultClick(result)}
          className="w-full p-3 hover:bg-lumio-surface/50 transition-colors cursor-pointer border-b border-border last:border-b-0 group"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleResultClick(result);
            }
          }}
        >
          <div className="flex items-start gap-3 pointer-events-none">
            {result.image ? (
              <Avatar className="h-10 w-10 flex-shrink-0">
                <AvatarImage src={result.image} alt={result.title} />
                <AvatarFallback>{result.title[0]}</AvatarFallback>
              </Avatar>
            ) : (
              <div className="h-10 w-10 bg-lumio-surface rounded-full flex items-center justify-center flex-shrink-0 group-hover:bg-lumio-surface/70">
                {getTypeIcon(result.type)}
              </div>
            )}
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h4 className="font-medium text-foreground truncate group-hover:text-primary transition-colors">
                  {result.title}
                </h4>
                {result.has_g_domain && result.title.endsWith('.g') && (
                  <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-500 border-blue-500/20">
                    .g
                  </Badge>
                )}
                <Badge 
                  variant="secondary" 
                  className={`text-xs ${getTypeColor(result.type === 'user' && result.is_verified_creator ? 'creator' : result.type)}`}
                >
                  {result.type === 'user' && result.is_verified_creator ? 'creator' : result.type}
                </Badge>
              </div>
              
              {result.description && (
                <p className="text-sm text-muted-foreground line-clamp-1 mb-1">
                  {result.description}
                </p>
              )}
              
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                {result.creator && (
                  <span>by {result.creator}</span>
                )}
                
                {result.wallet_address && (
                  <span className="font-mono">
                    {result.wallet_address.slice(0, 6)}...{result.wallet_address.slice(-4)}
                  </span>
                )}
                
                {result.likes !== undefined && result.likes > 0 && (
                  <span className="flex items-center gap-1">
                    <Heart className="w-3 h-3" />
                    {result.likes}
                  </span>
                )}
                
                {result.tags && result.tags.length > 0 && (
                  <span className="flex items-center gap-1">
                    {result.tags.slice(0, 2).map(tag => (
                      <Badge key={tag} variant="outline" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}